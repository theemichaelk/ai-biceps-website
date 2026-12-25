#!/usr/bin/env node
/**
 * TSBR Growth OS Official CLI (cli/tsbr.mjs)
 * Zero external dependencies — works with Node 18+ across Windows, macOS, and Linux.
 * Connects directly to your live TSBR Growth OS Edge API, Unified CLI Command Runner,
 * Antigravity CLI (agy) Headless Primary Engine, Subscriptions, Billing, Services, and Webhooks.
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { detectAgyCli, runAgyCliHeadless } from "./tsbr-agy-cli.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");

function loadDotEnv() {
  const envPath = path.join(REPO_ROOT, ".env");
  const out = {};
  if (!fs.existsSync(envPath)) return out;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([^#=]+?)\s*=\s*(.+)$/);
    if (m) out[m[1].trim()] = m[2].trim().replace(/^["']|["']$/g, "");
  }
  return out;
}

const dotEnv = loadDotEnv();

function parseArgs(argv) {
  const pos = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith("--")) {
      const k = arg.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        flags[k] = true;
      } else {
        flags[k] = next;
        i++;
      }
    } else {
      pos.push(arg);
    }
  }
  return { pos, flags };
}

const { pos, flags } = parseArgs(process.argv.slice(2));
const BASE = String(flags.base || process.env.TSBR_API_BASE || dotEnv.TSBR_API_BASE || "https://tsbr-enterprises.pages.dev").replace(/\/+$/, "");
const ACCESS_CODE = String(flags.key || process.env.TSBR_SAAS_ACCESS_CODE || dotEnv.TSBR_SAAS_ACCESS_CODE || "").trim();
const JSON_MODE = Boolean(flags.json);

function headers(requireAuth = false) {
  const h = { "Content-Type": "application/json", Accept: "application/json", "User-Agent": "TSBR-CLI/2.0" };
  if (ACCESS_CODE) h["X-TSBR-Access-Code"] = ACCESS_CODE;
  else if (requireAuth) {
    console.error("Error: TSBR_SAAS_ACCESS_CODE not found. Pass --key <code> or set it in .env.");
    process.exit(1);
  }
  return h;
}

async function api(method, endpoint, body = null, requireAuth = false) {
  const url = `${BASE}${endpoint}`;
  const res = await fetch(url, {
    method,
    headers: headers(requireAuth),
    body: body !== null ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = { ok: res.ok, raw: text };
  }
  if (!res.ok) {
    if (JSON_MODE) console.log(JSON.stringify({ ok: false, status: res.status, error: data }, null, 2));
    else console.error(`HTTP ${res.status} (${endpoint}):`, data.error || JSON.stringify(data));
    process.exit(1);
  }
  return data;
}

function output(data, humanFn) {
  if (JSON_MODE || !humanFn) {
    console.log(JSON.stringify(data, null, 2));
  } else {
    humanFn(data);
  }
}

function printHelp() {
  console.log(`TSBR Growth OS CLI v2.0 (Base: ${BASE})

Usage:
  node cli/tsbr.mjs <command> [subcommand] [options]

Commands:
  health                                   Verify Edge APIs, CLI Command Runner, OpenAPI & Integrations
  commands                                 List all 18 structured TSBR CLI commands & 7 catalogs
  catalog <plans|services|agents|...>      Query live TSBR structured catalogs as JSON
  exec --cmd <name> [--args '{}']          Execute any TSBR command via /api/saas/cli-exec
  providers [test]                         Inspect or live-ping Antigravity Bridge, Gemini, OpenRouter & fal.ai
  agy status|ask|bridge                    Official Antigravity CLI (agy) Headless Engine (Primary Text)
  studio infographic|audio|image|flow-video|brief --topic "<text>" Run AI Creative Studio
  social list|connect|verify|publish       Manage & publish across all 16 social platforms
  maps grid|ingest|analyze|start|status    TSBR Map Pack Harvester, 7x7 Grid & Lead Scorer
  doc status|parse|ocr|nap|table --file <path> TSBR Document Intelligence (PDF/Office/OCR/Tables/NAP Drift)
  ask "<question>" [--engine auto|agy|api] Query TSBR Ask US (Antigravity CLI primary -> API fallback)
  search "<query>" [--topK 5]              Semantic search across TSBR knowledge
  audit --biz "<name>" --metro "<city>"    Run 15-Point Texas Local SEO & Map Pack Audit
  plan --biz "<name>" --metro "<city>"     Generate 90-Day Map Pack Velocity Plan
  debug --biz "<name>" --symptom "<text>"  Run 4-Phase Ranking Drop Debugger
  squad --team <id> --biz "<name>"         Run Multi-Agent Squad (local-pack-launch, ranking-drop-war-room, ...)
  subs list | create                       Manage live client subscriptions
  billing list | invoice | mark-paid       Manage client billing & hosted invoices
  service run --service <id> --biz "<name>" Execute one of the 6 active TSBR services
  webhook list | register | test | trigger Manage HMAC-SHA256 webhooks & inbound workflows
  llm-config [--client antigravity|claude|cursor|openai|n8n] Print ready-to-paste CLI/API config

Global Flags:
  --base <url>    Override API base URL (default: https://tsbr-enterprises.pages.dev)
  --key <code>    Override TSBR_SAAS_ACCESS_CODE
  --json          Output raw machine-readable JSON
`);
}

function buildClientConfig(client) {
  const cliExecUrl = `${BASE}/api/saas/cli-exec`;
  const openApiUrl = `${BASE}/api/openapi.json`;
  const keyPlaceholder = ACCESS_CODE ? "${TSBR_SAAS_ACCESS_CODE}" : "YOUR_TSBR_ACCESS_CODE";
  const cliPath = path.join(REPO_ROOT, "cli", "tsbr.mjs");

  if (client === "antigravity" || client === "agy") {
    return {
      mode: "cli-native",
      primaryHeadlessCommand: 'agy -p "<prompt>" --output-format json --disable-slash-commands --effort low',
      tsbrCliCommand: `node "${cliPath}" <command> --json`,
      windowsWrapper: ".\\scripts\\tsbr.ps1 <command> --json",
      skillPath: ".agents/skills/tsbr-antigravity-cli-engine/SKILL.md",
      edgeCommandRunner: cliExecUrl,
      localBridgeScript: ".\\scripts\\tsbr-agy-bridge.ps1",
    };
  }
  if (client === "claude" || client === "cursor") {
    return {
      mode: "cli-native",
      shellEntrypoint: `node "${cliPath}" <command> --json`,
      inspectCommands: `node "${cliPath}" commands --json`,
      edgeCommandRunner: cliExecUrl,
      env: {
        TSBR_API_BASE: BASE,
        TSBR_SAAS_ACCESS_CODE: keyPlaceholder,
      },
    };
  }
  if (client === "openai") {
    return {
      schemaUrl: openApiUrl,
      cliExecUrl,
      authentication: { type: "api_key", auth_type: "custom", custom_auth_header: "X-TSBR-Access-Code" },
    };
  }
  if (client === "n8n" || client === "zapier" || client === "make") {
    return {
      inboundTriggerUrl: `${BASE}/api/saas/webhooks`,
      cliExecUrl,
      method: "POST",
      headers: { "Content-Type": "application/json", "X-TSBR-Access-Code": keyPlaceholder },
      sampleBody: {
        action: "inbound-trigger",
        workflow: "run-audit",
        input: { businessName: "Lone Star Industrial HVAC", metro: "Houston", vertical: "Commercial HVAC & Mechanical" },
      },
      outboundSignatureHeader: "X-TSBR-Signature",
    };
  }
  return { cliExecUrl, openApiUrl, llmsTxtUrl: `${BASE}/llms.txt`, webhooksUrl: `${BASE}/api/saas/webhooks` };
}

async function main() {
  const cmd = pos[0];
  if (!cmd || cmd === "help" || flags.help) {
    printHelp();
    return;
  }

  if (cmd === "llm-config") {
    const cfg = buildClientConfig(String(flags.client || "claude").toLowerCase());
    console.log(JSON.stringify(cfg, null, 2));
    return;
  }

  if (cmd === "health" || cmd === "doctor") {
    const [cliInfo, intInfo] = await Promise.all([
      api("GET", "/api/saas/cli-exec", null, false),
      ACCESS_CODE ? api("GET", "/api/saas/integrations", null, true) : Promise.resolve(null),
    ]);
    const report = { ok: true, base: BASE, cliRunner: cliInfo, integrations: intInfo };
    output(report, (r) => {
      console.log(`TSBR Growth OS Health (${r.base})`);
      console.log(`  CLI Runner:   ${r.cliRunner.endpoint} (${r.cliRunner.counts.commands} commands, ${r.cliRunner.counts.catalogs} catalogs)`);
      console.log(`  OpenAPI 3.1:  ${r.cliRunner.openapiUrl}`);
      console.log(`  llms.txt:     ${r.cliRunner.llmsTxtUrl}`);
      if (r.integrations && r.integrations.connectors) {
        const c = r.integrations.connectors;
        console.log(`  LLM Router:   primary=${c.llmRouter.primary} (${c.llmRouter.activeCount} active providers)`);
        console.log(`  Vector Brain: ${c.vectorBrain.status} (${c.vectorBrain.totalVectors} vectors across ${c.vectorBrain.namespaces} namespaces)`);
        console.log(`  Billing:      ${c.stripeBilling.status}`);
        console.log(`  Webhooks:     ${c.webhooks.status} (${c.webhooks.supportedEvents.length} events, HMAC-SHA256)`);
      }
    });
    return;
  }

  if (cmd === "commands") {
    const data = await api("GET", "/api/saas/cli-exec", null, false);
    output(data, (d) => {
      console.log(`TSBR Growth OS CLI Commands (${d.counts.commands} commands, ${d.counts.catalogs} catalogs):`);
      for (const c of d.commands || []) {
        console.log(`  - ${c.name.padEnd(20)} ${c.cliSyntax}`);
      }
    });
    return;
  }

  if (cmd === "catalog") {
    const catName = pos[1] || flags.name || "plans";
    const data = await api("GET", `/api/saas/cli-exec?catalog=${encodeURIComponent(catName)}`, null, false);
    output(data);
    return;
  }

  if (cmd === "exec") {
    const targetCmd = flags.cmd || pos[1];
    const targetArgs = flags.args ? JSON.parse(flags.args) : {};
    const data = await api("POST", "/api/saas/cli-exec", { command: targetCmd, args: targetArgs }, false);
    output(data);
    return;
  }

  if (cmd === "providers") {
    const sub = pos[1] || "status";
    const data = sub === "test"
      ? await api("POST", "/api/saas/ai-providers", { action: "test" }, true)
      : await api("GET", "/api/saas/ai-providers", null, true);
    output(data);
    return;
  }

  if (cmd === "studio") {
    const modeMap = { audio: "notebook-audio", infographic: "infographic", image: "image", "flow-video": "flow-video", brief: "deep-brief" };
    const mode = modeMap[pos[1] || "infographic"] || pos[1] || "infographic";
    const data = await api(
      "POST",
      "/api/saas/studio",
      {
        mode,
        businessName: flags.biz || "Lone Star Industrial HVAC",
        metro: flags.metro || "Houston",
        topic: flags.topic || pos.slice(2).join(" ") || "Texas B2B Map Pack & AI Overview Velocity",
        prompt: flags.prompt || "",
        model: flags.model || "",
        generateVisual: Boolean(flags.visual),
        synthesizeAudio: flags.noAudio ? false : true,
      },
      true
    );
    output(data);
    return;
  }

  if (cmd === "social") {
    const sub = pos[1] || "list";
    if (sub === "list") {
      const data = await api("GET", "/api/saas/social-connect", null, true);
      output(data, (d) => {
        console.log(`TSBR Social Connect (${d.connectedCount}/${d.totalChannels} connected):`);
        for (const c of d.channels || []) {
          console.log(`  - [${c.connected ? "ON " : "OFF"}] ${c.name} (${c.id}) | ${c.connectionMode} ${c.handleOrUrl || ""}`);
        }
      });
      return;
    }
    if (sub === "connect") {
      output(
        await api(
          "POST",
          "/api/saas/social-connect",
          {
            action: "connect",
            channelId: flags.channel || pos[2],
            handleOrUrl: flags.url || "",
            accountId: flags.account || "",
            webhookUrl: flags.webhook || "",
          },
          true
        )
      );
      return;
    }
    if (sub === "verify") {
      output(await api("POST", "/api/saas/social-connect", { action: "verify", channelId: flags.channel || pos[2] }, true));
      return;
    }
    if (sub === "publish") {
      const channels = flags.channels
        ? String(flags.channels).split(",").map((s) => s.trim()).filter(Boolean)
        : ["facebook-business-page", "instagram", "twitter", "linkedin-company-page"];
      output(
        await api(
          "POST",
          "/api/saas/social-connect",
          {
            action: "publish",
            channels,
            message: flags.message || flags.topic || pos.slice(2).join(" ") || "TSBR Growth OS Texas B2B Local SEO update",
            businessName: flags.biz || "TSBR Enterprises",
            metro: flags.metro || "Houston",
            linkUrl: flags.link || "",
            mediaUrl: flags.media || "",
            aiAdapt: Boolean(flags.ai),
            dryRun: !flags.live,
          },
          true
        )
      );
      return;
    }
  }

  if (cmd === "maps") {
    const sub = pos[1] || "grid";
    const verticalVal = flags.vertical || flags.keyword || "Commercial HVAC & Mechanical";
    if (sub === "grid") {
      const rawGrid = String(flags.size || flags.grid || "5").split(/x/i)[0];
      output(
        await api(
          "POST",
          "/api/saas/maps-intel",
          {
            action: "grid-plan",
            metro: flags.metro || "Houston",
            vertical: verticalVal,
            gridSize: parseInt(rawGrid, 10) || 5,
            radiusKm: Number(flags.radius || 16),
          },
          true
        )
      );
      return;
    }
    if (sub === "ingest") {
      let csv = "";
      let useSample = Boolean(flags.sample);
      if (flags.file) {
        const fp = path.resolve(String(flags.file));
        csv = fs.readFileSync(fp, "utf8");
      } else if (!useSample) {
        useSample = true;
      }
      output(
        await api(
          "POST",
          "/api/saas/maps-intel",
          {
            action: "ingest",
            metro: flags.metro || "Houston",
            vertical: verticalVal,
            tenantBusiness: flags.client || "",
            csv: csv || undefined,
            useSample,
          },
          true
        )
      );
      return;
    }
    if (sub === "analyze") {
      output(
        await api(
          "POST",
          "/api/saas/maps-intel",
          {
            action: "analyze-gaps",
            businessName: flags.biz || "Lone Star Industrial HVAC",
            metro: flags.metro || "Houston",
            vertical: verticalVal,
          },
          true
        )
      );
      return;
    }
    if (sub === "start") {
      output(
        await api(
          "POST",
          "/api/saas/maps-intel",
          {
            action: "start-job",
            metro: flags.metro || "Houston",
            vertical: flags.vertical || "Commercial HVAC & Mechanical",
            depth: Number(flags.depth || 1),
            extractEmails: Boolean(flags.emails),
          },
          true
        )
      );
      return;
    }
    if (sub === "status") {
      output(await api("POST", "/api/saas/maps-intel", { action: "job-status", jobId: flags.id || pos[2] }, true));
      return;
    }
  }

  if (cmd === "doc") {
    const sub = pos[1] || "status";
    if (sub === "status") {
      output(await api("GET", "/api/saas/doc-intel", null, true));
      return;
    }
    const modeMap = { parse: "doc-parse", ocr: "ocr-text", nap: "nap-extract", table: "table-extract", tables: "table-extract" };
    const mode = modeMap[sub] || sub || "doc-parse";
    const payload = {
      mode,
      metro: flags.metro || "",
      tenantBusiness: flags.client || "",
      syncToBrain: flags["no-sync"] ? false : true,
    };
    if (flags["expect-biz"] || flags["expect-phone"] || flags["expect-addr"] || flags["expect-web"]) {
      payload.expectedNap = {
        businessName: flags["expect-biz"] || flags.client || "",
        phone: flags["expect-phone"] || "",
        address: flags["expect-addr"] || "",
        website: flags["expect-web"] || "",
        metro: flags.metro || "",
      };
    }
    if (flags.file) {
      const fp = path.resolve(String(flags.file));
      const ext = path.extname(fp).toLowerCase();
      payload.fileName = path.basename(fp);
      if ([".docx", ".xlsx", ".pptx"].includes(ext)) {
        payload.rawText = execFileSync("python", [path.join(REPO_ROOT, "scripts", "extract-office-md.py"), fp], {
          encoding: "utf8",
          timeout: 20000,
        });
      } else {
        const mimeMap = {
          ".png": "image/png",
          ".jpg": "image/jpeg",
          ".jpeg": "image/jpeg",
          ".webp": "image/webp",
          ".pdf": "application/pdf",
          ".txt": "text/plain",
          ".md": "text/markdown",
          ".csv": "text/csv",
          ".html": "text/html",
        };
        const mime = mimeMap[ext] || "text/plain";
        if (mime.startsWith("text/")) {
          payload.rawText = fs.readFileSync(fp, "utf8");
        } else {
          payload.mimeType = mime;
          payload.fileBase64 = fs.readFileSync(fp).toString("base64");
        }
      }
    } else if (flags.url) {
      payload.fileUrl = String(flags.url);
      payload.fileName = path.basename(new URL(String(flags.url)).pathname) || "remote-document";
    } else if (flags.text) {
      payload.rawText = String(flags.text);
      payload.fileName = "inline-text.md";
    } else {
      payload.useSample = true;
      payload.fileName = "sample-texas-b2b-capability.pdf";
    }
    output(await api("POST", "/api/saas/doc-intel", payload, true));
    return;
  }

  if (cmd === "agy" || cmd === "antigravity") {
    const sub = pos[1] || "status";
    if (sub === "status") {
      const cli = detectAgyCli();
      output({ ok: cli.installed, cli }, (d) => {
        console.log(`TSBR Antigravity CLI (agy) Headless Engine Status:`);
        console.log(`  Installed: ${d.cli.installed ? `YES (v${d.cli.version}, mode=${d.cli.mode})` : "NO — Install Google Antigravity CLI (agy)"}`);
        if (d.cli.binaryPath) console.log(`  Binary:    ${d.cli.binaryPath}`);
        console.log(`  TSBR CLI:  .\\scripts\\tsbr.ps1 <command> --json (18 commands)`);
        console.log(`  Runner:    ${BASE}/api/saas/cli-exec`);
      });
      return;
    }
    if (sub === "ask") {
      const prompt = pos.slice(2).join(" ") || flags.prompt || flags.q || "Summarize TSBR Enterprises Texas B2B Local SEO methodology in 3 concise bullets.";
      const res = await runAgyCliHeadless({
        systemPrompt: "You are TSBR Growth OS, an enterprise Texas B2B Local SEO, Google Map Pack, and AI Overview strategist. Respond directly without running tools.",
        userPrompt: prompt,
        model: flags.model || "",
        effort: flags.effort || "low",
        timeoutMs: Number(flags.timeout || 55000),
      });
      if (res.ok) {
        output(res, (r) => console.log(`[antigravity-cli:${r.model} · ${r.latencyMs}ms]\n${r.text}`));
        return;
      }
      // Automatic fallback to TSBR Edge API when Antigravity CLI cannot complete
      const apiFallback = await api("POST", "/api/ask", { question: prompt }, false);
      output(
        {
          ok: true,
          provider: "tsbr-edge-fallback",
          agyCliFallbackReason: res.reason,
          needsLogin: Boolean(res.needsLogin),
          answer: apiFallback.answer || "",
          citations: apiFallback.citations || [],
        },
        (d) => {
          console.log(`[fallback: ${d.agyCliFallbackReason}]\n${d.answer}`);
        }
      );
      return;
    }
    if (sub === "bridge") {
      console.log("Start the authenticated TSBR Antigravity CLI (agy) Local Bridge via:");
      console.log("  .\\scripts\\tsbr-agy-bridge.ps1");
      console.log("Or directly via:");
      console.log("  node cli/tsbr-agy-bridge.mjs");
      return;
    }
  }

  if (cmd === "ask") {
    const q = pos.slice(1).join(" ") || flags.q || "How does TSBR Enterprises rank Texas B2B firms?";
    const engine = String(flags.engine || "auto").toLowerCase();
    if (engine === "agy" || engine === "cli" || engine === "auto") {
      const cliRes = await runAgyCliHeadless({
        systemPrompt: "You are Ask US for TSBR Enterprises (Texas B2B Local SEO, Google Business Profile & AI Search Agency). Give a concise, high-signal answer without invoking tools.",
        userPrompt: q,
        model: flags.model || "",
        effort: flags.effort || "low",
        timeoutMs: Number(flags.timeout || 50000),
      });
      if (cliRes.ok) {
        output({ ok: true, provider: "antigravity-cli", model: cliRes.model, answer: cliRes.text, latencyMs: cliRes.latencyMs }, (d) => {
          console.log(d.answer);
        });
        return;
      }
      if (engine === "agy" || engine === "cli") {
        output(cliRes);
        process.exit(1);
      }
    }
    const data = await api("POST", "/api/ask", { question: q }, false);
    output(data, (d) => {
      console.log(d.answer || JSON.stringify(d, null, 2));
    });
    return;
  }

  if (cmd === "search") {
    const q = pos.slice(1).join(" ") || flags.q || "Houston Map Pack";
    const topK = flags.topK || 5;
    const data = await api("GET", `/api/search?q=${encodeURIComponent(q)}&topK=${encodeURIComponent(topK)}`, null, false);
    output(data, (d) => {
      console.log(`Search "${q}" (${d.count} hits, source=${d.source}):`);
      for (const r of d.results || []) {
        console.log(`  - ${r.title} (${r.url})`);
      }
    });
    return;
  }

  if (cmd === "audit") {
    const data = await api(
      "POST",
      "/api/saas/audit-run",
      {
        businessName: flags.biz || pos[1] || "Texas Industrial Client",
        website: flags.website || "https://tsbrenterprises.com",
        metro: flags.metro || "Houston",
        vertical: flags.vertical || "Commercial HVAC & Mechanical",
        bottleneck: flags.bottleneck || "Climb into Top-3 Google Map Pack & AI Overviews",
      },
      true
    );
    output(data);
    return;
  }

  if (cmd === "plan") {
    const data = await api(
      "POST",
      "/api/saas/plan-generate",
      {
        businessName: flags.biz || pos[1] || "Texas Industrial Client",
        metro: flags.metro || "Houston",
        vertical: flags.vertical || "Commercial HVAC & Mechanical",
        branches: Number(flags.branches || 1),
      },
      true
    );
    output(data);
    return;
  }

  if (cmd === "debug") {
    const data = await api(
      "POST",
      "/api/saas/debug-trace",
      {
        businessName: flags.biz || pos[1] || "Texas Industrial Client",
        metro: flags.metro || "Dallas",
        symptom: flags.symptom || "Map Pack drop after GBP address edit",
      },
      true
    );
    output(data);
    return;
  }

  if (cmd === "squad") {
    const data = await api(
      "POST",
      "/api/saas/team-run",
      {
        teamId: flags.team || "local-pack-launch",
        businessName: flags.biz || pos[1] || "Texas Industrial Client",
        metro: flags.metro || "Houston",
        vertical: flags.vertical || "Commercial HVAC & Mechanical",
      },
      true
    );
    output(data);
    return;
  }

  if (cmd === "subs") {
    const sub = pos[1] || "list";
    if (sub === "list") {
      const data = await api("GET", "/api/saas/subscriptions", null, true);
      output(data, (d) => {
        console.log(`Active TSBR Subscriptions (${d.count}):`);
        for (const s of d.subscriptions || []) {
          console.log(`  - ${s.businessName} | ${s.planName} | ${s.metro} | ${s.status}/${s.billingStatus} | token=${s.portalToken}`);
        }
      });
      return;
    }
    if (sub === "create") {
      const data = await api(
        "POST",
        "/api/saas/subscriptions",
        {
          action: "create",
          businessName: flags.biz || "New Texas B2B Client",
          email: flags.email || "ops@texasclient.example",
          metro: flags.metro || "Houston",
          vertical: flags.vertical || "Commercial HVAC & Mechanical",
          planId: flags.plan || "multi-metro-growth",
          billingInterval: flags.billing || "monthly",
          branches: Number(flags.branches || 1),
        },
        true
      );
      output(data);
      return;
    }
  }

  if (cmd === "billing") {
    const sub = pos[1] || "list";
    if (sub === "list") {
      const data = await api("GET", "/api/saas/billing", null, true);
      output(data, (d) => {
        console.log(`TSBR Billing Ledger (${(d.invoices || []).length} invoices, collected=$${d.summary.totalCollectedDollars}, open=$${d.summary.totalOpenDollars}):`);
        for (const inv of d.invoices || []) {
          console.log(`  - ${inv.id} | ${inv.businessName} | $${inv.amountDollars} | ${inv.status} | due=${inv.dueDate}`);
        }
      });
      return;
    }
    if (sub === "invoice") {
      const data = await api(
        "POST",
        "/api/saas/billing",
        {
          action: "create-invoice",
          businessName: flags.biz || "Texas B2B Client",
          email: flags.email || "billing@texasclient.example",
          planId: flags.plan || "multi-metro-growth",
          customAmount: Number(flags.amount || 0),
          setupFee: Number(flags.setup || 0),
          discount: Number(flags.discount || 0),
          notes: flags.notes || "Created via TSBR CLI",
        },
        true
      );
      output(data);
      return;
    }
    if (sub === "mark-paid" || sub === "overdue" || sub === "refund") {
      const act = sub === "overdue" ? "mark-overdue" : sub;
      const data = await api("POST", "/api/saas/billing", { action: act, invoiceId: flags.id || pos[2] }, true);
      output(data);
      return;
    }
  }

  if (cmd === "service") {
    const data = await api(
      "POST",
      "/api/saas/service-execute",
      {
        serviceId: flags.service || "google-business-profile",
        featureId: flags.feature || "",
        subscriptionTier: flags.tier || "multi-metro-growth",
        businessName: flags.biz || "Lone Star Industrial HVAC",
        metro: flags.metro || "Houston",
        adminOverride: Boolean(flags.override),
      },
      true
    );
    output(data);
    return;
  }

  if (cmd === "webhook") {
    const sub = pos[1] || "list";
    if (sub === "list") {
      output(await api("GET", "/api/saas/webhooks", null, true));
      return;
    }
    if (sub === "register") {
      output(
        await api(
          "POST",
          "/api/saas/webhooks",
          {
            action: "register",
            name: flags.name || "Automation Endpoint",
            targetUrl: flags.url || flags.target,
            provider: flags.provider || "n8n",
          },
          true
        )
      );
      return;
    }
    if (sub === "test") {
      output(
        await api(
          "POST",
          "/api/saas/webhooks",
          {
            action: "test",
            event: flags.event || "subscription.created",
            targetUrl: flags.url || flags.target || "",
            dryRun: !flags.live,
          },
          true
        )
      );
      return;
    }
    if (sub === "trigger") {
      output(
        await api(
          "POST",
          "/api/saas/webhooks",
          {
            action: "inbound-trigger",
            workflow: flags.workflow || "run-audit",
            input: {
              businessName: flags.biz || "Lone Star Industrial HVAC",
              metro: flags.metro || "Houston",
            },
          },
          true
        )
      );
      return;
    }
  }

  console.error(`Unknown command: ${cmd}`);
  printHelp();
  process.exit(1);
}

main().catch((err) => {
  console.error("TSBR CLI Error:", err && err.message ? err.message : err);
  process.exit(1);
});
