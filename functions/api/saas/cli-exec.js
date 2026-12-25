/**
 * TSBR Growth OS Unified Edge CLI Command Runner (/api/saas/cli-exec)
 * Lean, CLI-native JSON command dispatcher powering Antigravity CLI (agy), TSBR CLI, and /app/admin.
 * - GET: Inspect all 18 structured TSBR CLI commands & 7 catalog queries
 * - POST: Execute any TSBR CLI command (`{ command, args }` or `{ commandLine }`) with live auth
 */

import { cors, json, requireSaasAuth } from "./_auth.js";
import { ACTIVE_SERVICES, SAAS_MODULES, SUBSCRIPTION_PLANS } from "./_catalog.js";
import { AGENT_PERSONAS, PRESET_TEAMS } from "./_agents_manifest.js";
import { onRequestGet as publicSearchGet } from "../search.js";
import { onRequestPost as publicAskPost } from "../ask.js";
import { onRequestPost as auditRunPost } from "./audit-run.js";
import { onRequestPost as planGenPost } from "./plan-generate.js";
import { onRequestPost as debugTracePost } from "./debug-trace.js";
import { onRequestPost as teamRunPost } from "./team-run.js";
import { onRequestPost as cannScanPost } from "./cannibalization-scan.js";
import { onRequestPost as contentAuditPost } from "./content-audit.js";
import { onRequestGet as subsGet, onRequestPost as subsPost } from "./subscriptions.js";
import { onRequestGet as billingGet, onRequestPost as billingPost } from "./billing.js";
import { onRequestPost as serviceExecPost } from "./service-execute.js";
import { onRequestGet as webhooksGet, onRequestPost as webhooksPost } from "./webhooks.js";
import { onRequestPost as studioPost } from "./studio.js";
import { onRequestGet as socialGet, onRequestPost as socialPost, SOCIAL_CHANNELS_CATALOG } from "./social-connect.js";
import { onRequestGet as mapsGet, onRequestPost as mapsPost, TEXAS_GRID_TEMPLATES } from "./maps-intel.js";
import { onRequestGet as docGet, onRequestPost as docPost, DOC_INTEL_MODES } from "./doc-intel.js";
import { onRequestGet as auditLogsGet, onRequestPost as auditLogsPost } from "./audit-logs.js";
import { AI_MODEL_ARSENAL } from "./_llm_router.js";
import { buildOpenApiSpec } from "../openapi.json.js";

export const CLI_COMMANDS = [
  {
    name: "search",
    cliSyntax: 'tsbr search "<query>" [--topK 5] --json',
    description: "Semantic search across TSBR Enterprises public guides, Texas city corridors, and services.",
    authRequired: false,
  },
  {
    name: "ask",
    cliSyntax: 'tsbr ask "<question>" [--engine auto|agy|api] --json',
    description: "Ask TSBR Enterprises AI strategist (Antigravity CLI primary locally -> Edge Vector Brain API fallback).",
    authRequired: false,
  },
  {
    name: "audit",
    cliSyntax: 'tsbr audit --biz "<name>" --metro "<city>" --json',
    description: "Run 15-Point Texas Local SEO, 7x7 Map Pack, NAP, and AI Overview Audit.",
    authRequired: true,
  },
  {
    name: "plan",
    cliSyntax: 'tsbr plan --biz "<name>" --metro "<city>" --json',
    description: "Generate a phased 90-Day Map Pack & AI Overview Velocity Plan.",
    authRequired: true,
  },
  {
    name: "debug",
    cliSyntax: 'tsbr debug --biz "<name>" --symptom "<text>" --json',
    description: "Run 4-Phase Forensic Ranking Drop & Map Pack Debugger.",
    authRequired: true,
  },
  {
    name: "squad",
    cliSyntax: 'tsbr squad --team <id> --biz "<name>" --json',
    description: "Dispatch a Multi-Agent SEO Squad in parallel (local-pack-launch, ranking-drop-war-room, etc.).",
    authRequired: true,
  },
  {
    name: "cannibalization",
    cliSyntax: 'tsbr exec --cmd cannibalization --args \'{"urls":[...]}\' --json',
    description: "Scan client Texas location pages for keyword cannibalization and intent overlap.",
    authRequired: true,
  },
  {
    name: "content-audit",
    cliSyntax: 'tsbr exec --cmd content-audit --args \'{"url":"https://..."}\' --json',
    description: "Grade a live URL for E-E-A-T, LocalBusiness schema, and AI Overview citation readiness.",
    authRequired: true,
  },
  {
    name: "subs",
    cliSyntax: "tsbr subs list|create --json",
    description: "List, create, or update live client subscriptions across TSBR's 4-tier catalog.",
    authRequired: true,
  },
  {
    name: "billing",
    cliSyntax: "tsbr billing list|invoice|mark-paid --json",
    description: "List client invoices, create hosted/Stripe invoices, or update invoice status.",
    authRequired: true,
  },
  {
    name: "service",
    cliSyntax: 'tsbr service run --service <id> --biz "<name>" --json',
    description: "Execute any of the 6 Active TSBR Services & 10 SaaS Engines with live tier gating.",
    authRequired: true,
  },
  {
    name: "webhook",
    cliSyntax: "tsbr webhook list|register|test|trigger --json",
    description: "Manage HMAC-SHA256 automation webhooks and inbound workflows for n8n/Zapier/Make/Slack.",
    authRequired: true,
  },
  {
    name: "studio-infographic",
    cliSyntax: 'tsbr studio infographic --biz "<name>" --metro "<city>" --topic "<text>" --json',
    description: "Notebook Infographic Maker (Antigravity/Gemini 4 spec + crisp SVG + optional Nano Banana/fal.ai art).",
    authRequired: true,
  },
  {
    name: "studio-audio",
    cliSyntax: 'tsbr studio audio --biz "<name>" --metro "<city>" --topic "<text>" --json',
    description: "Notebook Audio Overview Maker — 2-host executive script + playable Gemini 3.8 Flash TTS WAV.",
    authRequired: true,
  },
  {
    name: "studio-media",
    cliSyntax: 'tsbr studio image|flow-video|brief --topic "<text>" --json',
    description: "Generate Nano Banana / fal.ai HD images, Google Flow video storyboards, or Gemini 4 deep briefs.",
    authRequired: true,
  },
  {
    name: "social",
    cliSyntax: "tsbr social list|connect|verify --json",
    description: "List, connect, verify, or disconnect any of the 16 TSBR social platforms.",
    authRequired: true,
  },
  {
    name: "social-publish",
    cliSyntax: 'tsbr social publish --channels twitter,linkedin --message "<text>" --json',
    description: "AI-adapt and publish (or dry-run signed preview) across any subset or all 16 social platforms.",
    authRequired: true,
  },
  {
    name: "maps",
    cliSyntax: 'tsbr maps grid|ingest|analyze|start|status --metro Houston --json',
    description: "TSBR Map Pack Harvester — 7x7 Texas geo-grids, CSV/JSON lead scoring, spam detection & gap teardown.",
    authRequired: true,
  },
  {
    name: "doc",
    cliSyntax: 'tsbr doc parse|ocr|nap --file <path> [--client "<biz>"] --json',
    description: "TSBR Document Intelligence & OCR — PDF/image-to-Markdown parsing, screenshot OCR & Texas B2B NAP extraction.",
    authRequired: true,
  },
  {
    name: "logs",
    cliSyntax: "tsbr exec --cmd logs --args '{\"limit\":25}' --json",
    description: "Query live Cloudflare D1 audit_logs and replay webhook deliveries.",
    authRequired: true,
  },
];

export const CLI_CATALOGS = [
  "plans",
  "services",
  "agents",
  "openapi",
  "ai-models",
  "social-channels",
  "texas-grid-templates",
  "doc-modes",
];

function getCatalogData(name, origin) {
  switch (String(name || "").toLowerCase()) {
    case "plans":
      return { plans: SUBSCRIPTION_PLANS };
    case "services":
      return { services: ACTIVE_SERVICES, saasModules: SAAS_MODULES };
    case "agents":
      return { agents: AGENT_PERSONAS, presetTeams: PRESET_TEAMS };
    case "openapi":
      return buildOpenApiSpec(origin);
    case "ai-models":
      return { arsenal: AI_MODEL_ARSENAL };
    case "social-channels":
      return { totalChannels: SOCIAL_CHANNELS_CATALOG.length, channels: SOCIAL_CHANNELS_CATALOG };
    case "texas-grid-templates":
      return { metros: TEXAS_GRID_TEMPLATES.length, templates: TEXAS_GRID_TEMPLATES };
    case "doc-modes":
      return { count: DOC_INTEL_MODES.length, modes: DOC_INTEL_MODES };
    default:
      return null;
  }
}

export async function onRequestOptions(context = {}) {
  return cors(new Response(null, { status: 204 }), context.request);
}

export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const origin = url.origin || "https://tsbr-enterprises.pages.dev";
  const cat = url.searchParams.get("catalog");
  if (cat) {
    const data = getCatalogData(cat, origin);
    if (!data) {
      return cors(json({ ok: false, error: `Unknown catalog "${cat}". Use: ${CLI_CATALOGS.join(", ")}` }, 404));
    }
    return cors(json({ ok: true, catalog: cat, data }));
  }
  return cors(
    json({
      ok: true,
      interface: "TSBR Growth OS CLI-Native Command Runner",
      version: "2.1.0",
      endpoint: `${origin}/api/saas/cli-exec`,
      localCli: "node cli/tsbr.mjs",
      windowsWrapper: ".\\scripts\\tsbr.ps1",
      primaryLocalEngine: "agy (Google Antigravity CLI Headless)",
      counts: {
        commands: CLI_COMMANDS.length,
        catalogs: CLI_CATALOGS.length,
      },
      commands: CLI_COMMANDS,
      catalogs: CLI_CATALOGS,
      openapiUrl: `${origin}/api/openapi.json`,
      llmsTxtUrl: `${origin}/llms.txt`,
    })
  );
}

export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return cors(json({ ok: false, error: "Invalid JSON body." }, 400));
  }

  const command = String((body && body.command) || "").trim().toLowerCase();
  const a = (body && body.args && typeof body.args === "object") ? body.args : {};
  const origin = new URL(request.url).origin || "https://tsbr-enterprises.pages.dev";

  if (!command) {
    return cors(json({ ok: false, error: "Field `command` is required. GET /api/saas/cli-exec to list commands." }, 400));
  }

  if (command === "catalog") {
    const data = getCatalogData(a.name || a.catalog || "plans", origin);
    if (!data) {
      return cors(json({ ok: false, error: `Unknown catalog. Use one of: ${CLI_CATALOGS.join(", ")}` }, 404));
    }
    return cors(json({ ok: true, command: "catalog", cliEquivalent: `node cli/tsbr.mjs catalog ${a.name || "plans"} --json`, data }));
  }

  const spec = CLI_COMMANDS.find((c) => c.name === command);
  if (!spec) {
    return cors(json({ ok: false, error: `Unknown TSBR CLI command: ${command}` }, 404));
  }

  if (spec.authRequired) {
    const auth = await requireSaasAuth(request, env);
    if (!auth.ok) return auth.response;
  }

  const forwardHeaders = { "Content-Type": "application/json", Accept: "application/json" };
  for (const hName of [
    "X-TSBR-Access-Code",
    "Authorization",
    "Cookie",
    "X-TSBR-Gemini-Key",
    "X-TSBR-OpenRouter-Key",
    "X-TSBR-Fal-Key",
    "X-TSBR-Agy-Bridge-Url",
    "X-TSBR-Agy-Bridge-Token",
  ]) {
    const val = request.headers.get(hName);
    if (val) forwardHeaders[hName] = val;
  }

  const invokeGet = async (fn, pathAndQuery) => {
    const r = await fn({ request: new Request(`${origin}${pathAndQuery}`, { method: "GET", headers: forwardHeaders }), env });
    return { status: r.status, data: await r.json().catch(() => ({})) };
  };
  const invokePost = async (fn, pathOnly, payload) => {
    const r = await fn({
      request: new Request(`${origin}${pathOnly}`, { method: "POST", headers: forwardHeaders, body: JSON.stringify(payload || {}) }),
      env,
    });
    return { status: r.status, data: await r.json().catch(() => ({})) };
  };

  let out;
  switch (command) {
    case "search": {
      const q = encodeURIComponent(String(a.query || a.q || "Texas Local SEO"));
      const k = encodeURIComponent(String(a.topK || 5));
      out = await invokeGet(publicSearchGet, `/api/search?q=${q}&topK=${k}`);
      break;
    }
    case "ask":
      out = await invokePost(publicAskPost, "/api/ask", { question: a.question || a.q || "How does TSBR rank Texas B2B firms?" });
      break;
    case "audit":
      out = await invokePost(auditRunPost, "/api/saas/audit-run", a);
      break;
    case "plan":
      out = await invokePost(planGenPost, "/api/saas/plan-generate", a);
      break;
    case "debug":
      out = await invokePost(debugTracePost, "/api/saas/debug-trace", a);
      break;
    case "squad":
      out = await invokePost(teamRunPost, "/api/saas/team-run", a);
      break;
    case "cannibalization":
      out = await invokePost(cannScanPost, "/api/saas/cannibalization-scan", a);
      break;
    case "content-audit":
      out = await invokePost(contentAuditPost, "/api/saas/content-audit", a);
      break;
    case "subs":
      out = !a.action || a.action === "list" ? await invokeGet(subsGet, "/api/saas/subscriptions") : await invokePost(subsPost, "/api/saas/subscriptions", a);
      break;
    case "billing":
      out = !a.action || a.action === "list" ? await invokeGet(billingGet, "/api/saas/billing") : await invokePost(billingPost, "/api/saas/billing", a);
      break;
    case "service":
      out = await invokePost(serviceExecPost, "/api/saas/service-execute", a);
      break;
    case "webhook":
      out = !a.action || a.action === "list" ? await invokeGet(webhooksGet, "/api/saas/webhooks") : await invokePost(webhooksPost, "/api/saas/webhooks", a);
      break;
    case "studio-infographic":
      out = await invokePost(studioPost, "/api/saas/studio", { ...a, mode: "infographic" });
      break;
    case "studio-audio":
      out = await invokePost(studioPost, "/api/saas/studio", { ...a, mode: "notebook-audio" });
      break;
    case "studio-media":
      out = await invokePost(studioPost, "/api/saas/studio", { mode: "image", ...a });
      break;
    case "social":
      out = !a.action || a.action === "list" ? await invokeGet(socialGet, "/api/saas/social-connect") : await invokePost(socialPost, "/api/saas/social-connect", a);
      break;
    case "social-publish":
      out = await invokePost(socialPost, "/api/saas/social-connect", { ...a, action: "publish" });
      break;
    case "maps":
      out = a.action === "list" ? await invokeGet(mapsGet, "/api/saas/maps-intel") : await invokePost(mapsPost, "/api/saas/maps-intel", a);
      break;
    case "doc":
      out = a.action === "status" ? await invokeGet(docGet, "/api/saas/doc-intel") : await invokePost(docPost, "/api/saas/doc-intel", a);
      break;
    case "logs":
      out = !a.action || a.action === "list"
        ? await invokeGet(auditLogsGet, `/api/saas/audit-logs?limit=${encodeURIComponent(a.limit || 25)}${a.type ? `&type=${encodeURIComponent(a.type)}` : ""}`)
        : await invokePost(auditLogsPost, "/api/saas/audit-logs", a);
      break;
    default:
      return cors(json({ ok: false, error: `Unhandled command: ${command}` }, 400));
  }

  return cors(
    json(
      {
        ok: out.status < 400 && (!out.data || out.data.ok !== false),
        command,
        cliEquivalent: spec.cliSyntax,
        status: out.status,
        data: out.data,
      },
      out.status >= 400 ? out.status : 200
    )
  );
}
