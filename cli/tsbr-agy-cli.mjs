#!/usr/bin/env node
/**
 * TSBR Growth OS — Official Google Antigravity CLI (`agy`) Headless Local Text Engine
 * Invokes `agy -p "<prompt>" --output-format json --disable-slash-commands` non-interactively
 * as the Tier 1 PRIMARY text engine, while immediately delegating non-text/multimodal tasks
 * (TTS audio, Nano Banana / fal.ai images, Flow video, embeddings) or unavailable runs to
 * TSBR's API providers (Direct Gemini API -> OpenRouter -> fal.ai).
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawn } from "node:child_process";

export const NON_CLI_TASK_TYPES = new Set([
  "tts",
  "audio",
  "notebook-audio-tts",
  "image",
  "nano-banana",
  "video",
  "flow-video",
  "embeddings",
  "vector",
]);

export const CLI_CAPABLE_TASK_TYPES = new Set([
  "text",
  "ask",
  "audit",
  "plan",
  "debug",
  "squad",
  "infographic-spec",
  "audio-script",
  "maps-gap-brief",
  "social-copy",
  "deep-brief",
]);

/**
 * Capability gate: Antigravity CLI (`agy`) headless print mode is primary for text generation,
 * and delegates multimodal/binary synthesis & embeddings to API providers.
 */
export function canAgyCliHandle(taskType = "text") {
  const norm = String(taskType || "text").trim().toLowerCase();
  if (!norm) return true;
  if (NON_CLI_TASK_TYPES.has(norm)) return false;
  if (norm.includes("tts") || norm.includes("image") || norm.includes("video") || norm.includes("embed")) {
    return false;
  }
  return true;
}

/**
 * Locate the official `agy` binary (direct native executable -> 100% shell-free spawn).
 */
export function resolveAgyCliInvocation() {
  const candidates = [];
  if (process.platform === "win32") {
    const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local");
    candidates.push(path.join(localAppData, "agy", "bin", "agy.exe"));
  } else {
    candidates.push(path.join(os.homedir(), ".local", "bin", "agy"));
    candidates.push("/usr/local/bin/agy");
  }

  for (const binPath of candidates) {
    if (fs.existsSync(binPath)) {
      return {
        found: true,
        mode: "native-binary",
        command: binPath,
        binaryPath: binPath,
        shell: false,
      };
    }
  }

  try {
    const whichCmd = process.platform === "win32" ? "where.exe" : "which";
    const foundPath = execFileSync(whichCmd, ["agy"], { encoding: "utf8", timeout: 4000 })
      .split(/\r?\n/)
      .map((s) => s.trim())
      .find(Boolean);
    if (foundPath) {
      return {
        found: true,
        mode: "path-binary",
        command: foundPath,
        binaryPath: foundPath,
        shell: process.platform === "win32" && /\.(cmd|bat|ps1)$/i.test(foundPath),
      };
    }
  } catch {
    // not found on PATH
  }

  return {
    found: false,
    mode: "missing",
    command: "",
    binaryPath: "",
    shell: false,
  };
}

/**
 * Parse JSON returned by `agy -p "<prompt>" --output-format json`:
 * { conversation_id, status, response, duration_seconds, num_turns, usage }
 */
export function parseAgyCliJsonOutput(stdout) {
  const raw = String(stdout || "").trim();
  if (!raw) return { ok: false, text: "", usage: null, conversationId: "", error: "Empty stdout from Antigravity CLI." };

  const tryParse = (str) => {
    try {
      return JSON.parse(str);
    } catch {
      return null;
    }
  };

  let parsed = tryParse(raw);
  if (!parsed) {
    const firstBrace = raw.indexOf("{");
    const lastBrace = raw.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      parsed = tryParse(raw.slice(firstBrace, lastBrace + 1));
    }
  }

  if (parsed && typeof parsed === "object") {
    if (parsed.error || (parsed.status && String(parsed.status).toUpperCase() === "ERROR")) {
      const msg =
        typeof parsed.error === "string"
          ? parsed.error
          : (parsed.error && parsed.error.message) || parsed.message || JSON.stringify(parsed.error || parsed);
      return { ok: false, text: "", usage: parsed.usage || null, conversationId: parsed.conversation_id || "", error: msg };
    }
    const text = String(parsed.response ?? parsed.text ?? parsed.output ?? "").trim();
    if (text) {
      return {
        ok: true,
        text,
        usage: parsed.usage || null,
        conversationId: parsed.conversation_id || "",
        durationSeconds: parsed.duration_seconds || null,
        error: null,
      };
    }
  }

  if (!raw.startsWith("{") && raw.length > 0 && !/please log in|agy login/i.test(raw)) {
    return { ok: true, text: raw, usage: null, conversationId: "", error: null };
  }

  return { ok: false, text: "", usage: null, conversationId: "", error: "Unparseable Antigravity CLI JSON response." };
}

export function detectAgyCli() {
  const inv = resolveAgyCliInvocation();
  const settingsPath = path.join(os.homedir(), ".gemini", "antigravity-cli", "settings.json");
  const settingsExists = fs.existsSync(settingsPath);
  if (!inv.found) {
    return {
      installed: false,
      version: "",
      binaryPath: "",
      settingsPath,
      settingsExists,
      installHint: "Install Google Antigravity CLI (agy) and run: agy login",
    };
  }
  let version = "";
  let versionError = "";
  try {
    version = execFileSync(inv.command, ["--version"], {
      encoding: "utf8",
      timeout: 8000,
      shell: inv.shell,
      windowsHide: true,
    })
      .trim()
      .split(/\r?\n/)
      .pop()
      .trim();
  } catch (err) {
    versionError = err && err.message ? err.message : "Failed to inspect Antigravity CLI version";
  }
  return {
    installed: true,
    mode: inv.mode,
    version,
    versionError,
    binaryPath: inv.binaryPath,
    settingsPath,
    settingsExists,
  };
}

/**
 * Run official Antigravity CLI (`agy`) in non-interactive headless print mode:
 *   agy -p "<prompt>" --output-format json --disable-slash-commands --effort low --print-timeout <sec>s
 */
export async function runAgyCliHeadless({
  systemPrompt = "",
  userPrompt = "",
  prompt = "",
  model = "",
  effort = "",
  taskType = "text",
  timeoutMs = 55000,
  cwd = process.cwd(),
} = {}) {
  const started = Date.now();
  if (!canAgyCliHandle(taskType)) {
    return {
      ok: false,
      provider: "antigravity-cli",
      delegateToApi: true,
      reason: `Task type "${taskType}" requires multimodal/API provider; delegating from Antigravity CLI.`,
      latencyMs: Date.now() - started,
    };
  }

  const inv = resolveAgyCliInvocation();
  if (!inv.found) {
    return {
      ok: false,
      provider: "antigravity-cli",
      delegateToApi: true,
      reason: "Antigravity CLI (agy) is not installed on PATH.",
      latencyMs: Date.now() - started,
    };
  }

  const fullPrompt = [
    systemPrompt ? `SYSTEM INSTRUCTIONS:\n${String(systemPrompt).trim()}\n` : "",
    String(userPrompt || prompt || "").trim(),
  ]
    .filter(Boolean)
    .join("\n")
    .trim();

  if (!fullPrompt) {
    return { ok: false, provider: "antigravity-cli", delegateToApi: false, reason: "Prompt is empty.", latencyMs: 0 };
  }

  const effTimeoutMs = Math.max(5000, Number(timeoutMs) || 55000);
  const timeoutSec = Math.max(5, Math.floor(effTimeoutMs / 1000) - 2);
  const effLevel = String(effort || process.env.TSBR_AGY_EFFORT || "low").trim().toLowerCase();
  const cleanModel = String(model || process.env.TSBR_AGY_MODEL || "").replace(/^antigravity-cli:/, "").trim();

  // Pass directly as -p argument when <= 6000 chars (avoiding stdin hang); pipe via stdin for huge prompts
  const useStdin = fullPrompt.length > 6000;
  const args = useStdin
    ? ["-p", "", "--output-format", "json", "--disable-slash-commands", "--print-timeout", `${timeoutSec}s`]
    : ["-p", fullPrompt, "--output-format", "json", "--disable-slash-commands", "--print-timeout", `${timeoutSec}s`];

  if (["none", "low", "medium", "high", "xhigh", "max"].includes(effLevel)) {
    args.push("--effort", effLevel);
  }
  if (cleanModel && cleanModel !== "default" && cleanModel !== "auto") {
    args.push("--model", cleanModel);
  }

  return await new Promise((resolve) => {
    let stdout = "";
    let stderr = "";
    let settled = false;
    const finish = (res) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ ...res, latencyMs: Date.now() - started });
    };

    const child = spawn(inv.command, args, {
      cwd,
      env: process.env,
      shell: inv.shell,
      windowsHide: true,
      stdio: ["pipe", "pipe", "pipe"],
    });

    const timer = setTimeout(() => {
      try {
        child.kill("SIGTERM");
      } catch {
        // ignore
      }
      finish({
        ok: false,
        provider: "antigravity-cli",
        delegateToApi: true,
        reason: `Antigravity CLI timed out after ${effTimeoutMs}ms; falling back to API.`,
      });
    }, effTimeoutMs);

    const checkAuthPrompt = (chunkStr) => {
      if (/run.*agy login|not logged in|authentication required|sign in to antigravity/i.test(chunkStr)) {
        try {
          child.kill("SIGTERM");
        } catch {
          // ignore
        }
        finish({
          ok: false,
          provider: "antigravity-cli",
          needsLogin: true,
          delegateToApi: true,
          reason: "Antigravity CLI requires sign-in (`agy login`). Falling back to API.",
        });
      }
    };

    child.stdout.on("data", (d) => {
      const s = d.toString("utf8");
      stdout += s;
      checkAuthPrompt(s);
    });

    child.stderr.on("data", (d) => {
      const s = d.toString("utf8");
      stderr += s;
      checkAuthPrompt(s);
    });

    child.on("error", (err) => {
      finish({
        ok: false,
        provider: "antigravity-cli",
        delegateToApi: true,
        reason: `Failed to spawn Antigravity CLI (agy): ${err.message}`,
      });
    });

    child.on("close", (code) => {
      if (settled) return;
      const parsed = parseAgyCliJsonOutput(stdout);
      if (code === 0 && parsed.ok && parsed.text) {
        finish({
          ok: true,
          provider: "antigravity-cli",
          model: cleanModel || "antigravity-default",
          text: parsed.text,
          conversationId: parsed.conversationId,
          usage: parsed.usage,
          delegateToApi: false,
        });
        return;
      }
      finish({
        ok: false,
        provider: "antigravity-cli",
        delegateToApi: true,
        exitCode: code,
        reason: parsed.error || stderr.trim().slice(0, 320) || `Antigravity CLI exited with code ${code}`,
      });
    });

    try {
      if (useStdin) child.stdin.write(fullPrompt, "utf8");
      child.stdin.end();
    } catch {
      // ignore
    }
  });
}

// Standalone CLI mode: `node cli/tsbr-agy-cli.mjs --status` or `--prompt "..."`
if (process.argv[1]?.endsWith("tsbr-agy-cli.mjs")) {
  const args = process.argv.slice(2);
  if (args.includes("--status") || args.length === 0) {
    console.log(JSON.stringify({ ok: true, cli: detectAgyCli() }, null, 2));
  } else {
    const pIdx = args.indexOf("--prompt");
    const prompt = pIdx >= 0 ? args[pIdx + 1] : args.filter((a) => !a.startsWith("--")).join(" ");
    const mIdx = args.indexOf("--model");
    const model = mIdx >= 0 ? args[mIdx + 1] : "";
    const out = await runAgyCliHeadless({ prompt, model, timeoutMs: 55000 });
    console.log(JSON.stringify(out, null, 2));
    if (!out.ok) process.exitCode = 1;
  }
}
