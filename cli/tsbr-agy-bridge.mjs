#!/usr/bin/env node
/**
 * TSBR Growth OS — Authenticated Local HTTP Bridge for Google Antigravity CLI (`agy`)
 * Exposes `GET /health` and `POST /v1/generate` on `127.0.0.1:8788` (configurable) so
 * local web apps and Cloudflare Pages Edge Functions (via optional Cloudflare Tunnel /
 * TSBR_AGY_BRIDGE_URL) can use `agy -p "<prompt>" --output-format json` as Tier 1 Primary
 * text engine with automatic failover when offline or on multimodal tasks.
 */

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { canAgyCliHandle, detectAgyCli, runAgyCliHeadless } from "./tsbr-agy-cli.mjs";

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
const HOST = process.env.TSBR_AGY_BRIDGE_HOST || "127.0.0.1";
const PORT = Number(process.env.TSBR_AGY_BRIDGE_PORT || 8788);
const AUTH_TOKEN = String(
  process.env.TSBR_AGY_BRIDGE_TOKEN ||
    dotEnv.TSBR_AGY_BRIDGE_TOKEN ||
    process.env.TSBR_SAAS_ACCESS_CODE ||
    dotEnv.TSBR_SAAS_ACCESS_CODE ||
    ""
).trim();
const MAX_BODY_BYTES = 256 * 1024;
const MAX_CONCURRENCY = Number(process.env.TSBR_AGY_BRIDGE_CONCURRENCY || 2);

let activeJobs = 0;
let cachedCliInfo = null;
let cachedCliAt = 0;

function getCachedCliInfo() {
  const now = Date.now();
  if (!cachedCliInfo || now - cachedCliAt > 60000) {
    cachedCliInfo = detectAgyCli();
    cachedCliAt = now;
  }
  return cachedCliInfo;
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-TSBR-Bridge-Token, X-TSBR-Access-Code",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function isAuthorized(req) {
  if (!AUTH_TOKEN) return true;
  const auth = String(req.headers.authorization || "");
  const bearer = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
  const hdr = String(req.headers["x-tsbr-bridge-token"] || req.headers["x-tsbr-access-code"] || "").trim();
  return bearer === AUTH_TOKEN || hdr === AUTH_TOKEN;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let bytes = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      bytes += chunk.length;
      if (bytes > MAX_BODY_BYTES) {
        reject(new Error("Payload too large (max 256 KB)."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch {
        reject(new Error("Invalid JSON body."));
      }
    });
    req.on("error", reject);
  });
}

export function createAgyBridgeServer() {
  return http.createServer(async (req, res) => {
    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Content-Type, Authorization, X-TSBR-Bridge-Token, X-TSBR-Access-Code",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      });
      res.end();
      return;
    }

    const urlPath = (req.url || "/").split("?")[0];

    if (req.method === "GET" && (urlPath === "/health" || urlPath === "/")) {
      const cli = getCachedCliInfo();
      sendJson(res, cli.installed ? 200 : 503, {
        ok: cli.installed,
        service: "tsbr-agy-cli-bridge",
        version: "1.0.0",
        primaryEngine: "antigravity-cli-headless",
        cli: {
          installed: cli.installed,
          version: cli.version,
          mode: cli.mode,
          binaryPath: cli.binaryPath,
        },
        activeJobs,
        maxConcurrency: MAX_CONCURRENCY,
      });
      return;
    }

    if (req.method === "POST" && urlPath === "/v1/generate") {
      if (!isAuthorized(req)) {
        sendJson(res, 401, { ok: false, error: "Unauthorized bridge token." });
        return;
      }
      if (activeJobs >= MAX_CONCURRENCY) {
        sendJson(res, 429, {
          ok: false,
          delegateToApi: true,
          error: `Bridge concurrency limit (${MAX_CONCURRENCY}) reached; delegating to API.`,
        });
        return;
      }

      let body;
      try {
        body = await readJsonBody(req);
      } catch (err) {
        sendJson(res, 400, { ok: false, error: err.message });
        return;
      }

      const taskType = String(body.taskType || "text");
      if (!canAgyCliHandle(taskType)) {
        sendJson(res, 422, {
          ok: false,
          delegateToApi: true,
          error: `Task type "${taskType}" requires multimodal/API provider.`,
        });
        return;
      }

      activeJobs++;
      try {
        const result = await runAgyCliHeadless({
          systemPrompt: body.systemPrompt || "",
          userPrompt: body.userPrompt || body.prompt || "",
          model: body.model || "",
          effort: body.effort || "low",
          taskType,
          timeoutMs: Math.min(90000, Number(body.timeoutMs || 55000)),
        });
        sendJson(res, result.ok ? 200 : 502, result);
      } finally {
        activeJobs = Math.max(0, activeJobs - 1);
      }
      return;
    }

    sendJson(res, 404, { ok: false, error: "Not found. Use GET /health or POST /v1/generate." });
  });
}

if (process.argv[1]?.endsWith("tsbr-agy-bridge.mjs")) {
  const server = createAgyBridgeServer();
  server.listen(PORT, HOST, () => {
    console.log(`TSBR Antigravity CLI Local Bridge listening on http://${HOST}:${PORT}`);
    console.log(`  Auth Token: ${AUTH_TOKEN ? "Enabled (Bearer / X-TSBR-Bridge-Token)" : "Open (localhost only)"}`);
    console.log(`  Endpoints:  GET /health | POST /v1/generate`);
    const cli = getCachedCliInfo();
    console.log(`  Antigravity CLI: ${cli.installed ? `v${cli.version} (${cli.mode})` : "NOT FOUND"}`);
  });
}
