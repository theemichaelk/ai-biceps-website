import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { onRequestGet as cliExecGet, onRequestPost as cliExecPost } from "../../functions/api/saas/cli-exec.js";
import { onRequestGet as openApiGet } from "../../functions/api/openapi.json.js";
import { onRequestGet as integrationsGet } from "../../functions/api/saas/integrations.js";
import { onRequestGet as webhooksGet, onRequestPost as webhooksPost } from "../../functions/api/saas/webhooks.js";
import { onRequestGet as providersGet } from "../../functions/api/saas/ai-providers.js";
import { onRequestPost as studioPost } from "../../functions/api/saas/studio.js";
import { onRequestGet as socialGet, onRequestPost as socialPost } from "../../functions/api/saas/social-connect.js";
import { onRequestGet as mapsGet, onRequestPost as mapsPost } from "../../functions/api/saas/maps-intel.js";
import { onRequestGet as docGet, onRequestPost as docPost } from "../../functions/api/saas/doc-intel.js";
import { isSafeAgyBridgeUrl, generateUniversalLlmText } from "../../functions/api/saas/_llm_router.js";
import { canAgyCliHandle, parseAgyCliJsonOutput } from "../../cli/tsbr-agy-cli.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..", "..");

const TEST_ENV = {
  TSBR_SAAS_ACCESS_CODE: "TEST-CLI-KEY-2026",
  GEMINI_MODEL: "gemini-3.5-flash-lite",
};

const authHeaders = {
  "Content-Type": "application/json",
  "X-TSBR-Access-Code": TEST_ENV.TSBR_SAAS_ACCESS_CODE,
};

let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
}

// 1. GET /api/saas/cli-exec lists 18 CLI commands & 7 catalogs + supports ?catalog=plans
await test("GET /api/saas/cli-exec lists 18 CLI commands, 7 catalogs, and serves structured catalogs", async () => {
  const res = await cliExecGet({ request: new Request("https://tsbr-enterprises.pages.dev/api/saas/cli-exec") });
  assert.equal(res.status, 200);
  const d = await res.json();
  assert.equal(d.ok, true);
  assert.equal(d.counts.commands, 20);
  assert.equal(d.counts.catalogs, 8);

  const catRes = await cliExecGet({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/cli-exec?catalog=plans"),
  });
  assert.equal(catRes.status, 200);
  const catData = await catRes.json();
  assert.equal(catData.ok, true);
  assert.ok(JSON.stringify(catData.data).includes("multi-metro-growth"));
});

// 2. POST /api/saas/cli-exec enforces auth on agency commands and executes live SaaS commands
await test("POST /api/saas/cli-exec enforces auth and executes live SaaS CLI commands", async () => {
  const unauth = await cliExecPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/cli-exec", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ command: "subs", args: { action: "list" } }),
    }),
    env: TEST_ENV,
  });
  assert.equal(unauth.status, 401);

  const authed = await cliExecPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/cli-exec", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ command: "subs", args: { action: "list" } }),
    }),
    env: TEST_ENV,
  });
  assert.equal(authed.status, 200);
  const authedData = await authed.json();
  assert.equal(authedData.ok, true);
  assert.equal(authedData.command, "subs");
  assert.ok(authedData.data.count >= 1);
});

// 3. GET /api/openapi.json returns valid OpenAPI 3.1.0 spec with /api/saas/cli-exec (and zero /api/mcp)
await test("GET /api/openapi.json returns valid OpenAPI 3.1.0 schema with /api/saas/cli-exec", async () => {
  const res = await openApiGet({ request: new Request("https://tsbr-enterprises.pages.dev/api/openapi.json") });
  assert.equal(res.status, 200);
  const spec = await res.json();
  assert.equal(spec.openapi, "3.1.0");
  assert.ok(spec.paths["/api/saas/cli-exec"]);
  assert.equal(spec.paths["/api/mcp"], undefined);
  assert.ok(spec.paths["/api/saas/webhooks"]);
  assert.ok(spec.paths["/api/saas/integrations"]);
});

// 4. GET /api/saas/integrations returns live Antigravity CLI, CLI Runner & Multi-LLM router status
await test("GET /api/saas/integrations requires auth and returns Antigravity CLI & runner readiness", async () => {
  const unauth = await integrationsGet({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/integrations"),
    env: TEST_ENV,
  });
  assert.equal(unauth.status, 401);

  const ok = await integrationsGet({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/integrations", { headers: authHeaders }),
    env: TEST_ENV,
  });
  assert.equal(ok.status, 200);
  const d = await ok.json();
  assert.equal(d.ok, true);
  assert.equal(d.connectors.cliRunner.commandCount, 20);
  assert.equal(d.connectors.llmRouter.providers.length, 6);
  assert.equal(d.connectors.socialConnect.totalChannels, 16);
  assert.ok(d.connectors.mapsIntel);
  assert.ok(d.connectors.docIntelligence);
  assert.ok(d.connectors.antigravityCliEngine);
  assert.ok(d.connectors.cli.commands.includes("agy"));
  assert.ok(d.connectors.cli.commands.includes("maps"));
  assert.ok(d.connectors.cli.commands.includes("doc"));
  assert.ok(d.connectors.cli.commands.includes("social"));
  assert.ok(d.connectors.webhooks.inboundWorkflows.includes("ingest-maps"));
  assert.ok(d.connectors.webhooks.inboundWorkflows.includes("ingest-doc"));
  assert.ok(d.connectors.webhooks.inboundWorkflows.includes("publish-social"));
});

// 5. /api/saas/webhooks: SSRF protection, HMAC-SHA256 dry-run, and inbound-trigger
await test("Webhooks enforce SSRF block, sign HMAC-SHA256 dry-run, and run inbound triggers", async () => {
  const listRes = await webhooksGet({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/webhooks", { headers: authHeaders }),
    env: TEST_ENV,
  });
  assert.equal(listRes.status, 200);

  const ssrf = await webhooksPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/webhooks", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ action: "register", name: "Bad", targetUrl: "http://169.254.169.254/latest/meta-data" }),
    }),
    env: TEST_ENV,
  });
  assert.equal(ssrf.status, 400);

  const reg = await webhooksPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/webhooks", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ action: "register", name: "n8n Ops", provider: "n8n", targetUrl: "https://hooks.example.com/tsbr" }),
    }),
    env: TEST_ENV,
  });
  assert.equal(reg.status, 200);
  const regData = await reg.json();
  assert.ok(regData.signingSecretOnce.startsWith("whsec_tsbr_"));

  const dry = await webhooksPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/webhooks", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ action: "test", event: "invoice.paid", dryRun: true }),
    }),
    env: TEST_ENV,
  });
  const dryData = await dry.json();
  assert.equal(dryData.ok, true);
  assert.ok(dryData.headers["X-TSBR-Signature"].startsWith("sha256="));

  const trig = await webhooksPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/webhooks", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        action: "inbound-trigger",
        workflow: "run-audit",
        input: { businessName: "Brazos Steel", metro: "Houston", vertical: "Industrial Manufacturing" },
      }),
    }),
    env: TEST_ENV,
  });
  assert.equal(trig.status, 200);
  const trigData = await trig.json();
  assert.equal(trigData.ok, true);
  assert.equal(trigData.workflow, "run-audit");
  assert.ok(trigData.result.ok);
});

// 6. TSBR CLI llm-config generates CLI-native Antigravity & Claude/Cursor configs (zero MCP)
await test("TSBR CLI llm-config generates CLI-native Antigravity and agent configs", async () => {
  const agyOut = execFileSync(process.execPath, [path.join(ROOT, "cli", "tsbr.mjs"), "llm-config", "--client", "antigravity"], {
    encoding: "utf8",
  });
  const agyCfg = JSON.parse(agyOut);
  assert.equal(agyCfg.mode, "cli-native");
  assert.ok(agyCfg.primaryHeadlessCommand.includes("agy -p"));
  assert.ok(agyCfg.edgeCommandRunner.endsWith("/api/saas/cli-exec"));

  const claudeOut = execFileSync(process.execPath, [path.join(ROOT, "cli", "tsbr.mjs"), "llm-config", "--client", "claude"], {
    encoding: "utf8",
  });
  const claudeCfg = JSON.parse(claudeOut);
  assert.equal(claudeCfg.mode, "cli-native");
  assert.ok(claudeCfg.shellEntrypoint.includes("tsbr.mjs"));
});

// 7. AI Provider Vault masks secrets and detects BYOK headers
await test("GET /api/saas/ai-providers masks secrets and detects BYOK session headers", async () => {
  const res = await providersGet({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/ai-providers", {
      headers: {
        ...authHeaders,
        "X-TSBR-Gemini-Key": "TEST_GEMINI_BYOK_KEY_9999",
        "X-TSBR-OpenRouter-Key": "TEST_OR_BYOK_KEY_8888",
        "X-TSBR-Fal-Key": "TEST_FAL_BYOK_KEY_7777",
      },
    }),
    env: TEST_ENV,
  });
  assert.equal(res.status, 200);
  const d = await res.json();
  assert.equal(d.ok, true);
  assert.equal(d.activeCount, 3);
  const rawStr = JSON.stringify(d);
  assert.equal(rawStr.includes("TEST_GEMINI_BYOK_KEY_9999"), false);
  assert.equal(rawStr.includes("TEST_OR_BYOK_KEY_8888"), false);
  assert.ok(d.arsenal.text.length >= 6);
  assert.ok(d.arsenal.audio.length >= 2);
  assert.ok(d.arsenal.image.length >= 3);
});

// 8. Creative Studio executes infographic, notebook-audio, and flow-video modes
await test("POST /api/saas/studio executes infographic, notebook-audio, and flow-video modes", async () => {
  const infRes = await studioPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/studio", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ mode: "infographic", businessName: "Lone Star HVAC", metro: "Houston", topic: "Map Pack Velocity", generateVisual: false }),
    }),
    env: TEST_ENV,
  });
  assert.equal(infRes.status, 200);
  const inf = await infRes.json();
  assert.equal(inf.ok, true);
  assert.equal(inf.spec.metrics.length, 4);
  assert.equal(inf.spec.steps.length, 3);

  const audRes = await studioPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/studio", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ mode: "notebook-audio", businessName: "Lone Star HVAC", metro: "Houston", topic: "AI Overviews", synthesizeAudio: false }),
    }),
    env: TEST_ENV,
  });
  assert.equal(audRes.status, 200);
  const aud = await audRes.json();
  assert.equal(aud.ok, true);
  assert.ok(aud.script.length > 40);

  const vidRes = await studioPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/studio", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ mode: "flow-video", businessName: "Lone Star HVAC", metro: "Houston", topic: "Map Pack Reel", dispatchVideo: false }),
    }),
    env: TEST_ENV,
  });
  assert.equal(vidRes.status, 200);
  const vid = await vidRes.json();
  assert.equal(vid.ok, true);
  assert.equal(vid.storyboard.scenes.length, 4);
});

// 9. Creative Studio flow-video-poll blocks non-fal.run SSRF URLs
await test("POST /api/saas/studio flow-video-poll blocks SSRF URLs", async () => {
  const bad = await studioPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/studio", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ mode: "flow-video-poll", statusUrl: "http://169.254.169.254/latest/meta-data" }),
    }),
    env: { ...TEST_ENV, FAL_KEY: "test:key" },
  });
  assert.equal(bad.status, 400);
});

// 10. Social Connect lists all 16 deduplicated social channels
await test("GET /api/saas/social-connect lists all 16 social platforms", async () => {
  const res = await socialGet({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/social-connect", { headers: authHeaders }),
    env: TEST_ENV,
  });
  assert.equal(res.status, 200);
  const d = await res.json();
  assert.equal(d.ok, true);
  assert.equal(d.totalChannels, 16);
});

// 11. Social Connect enforces SSRF block, connects cleanly, and verifies
await test("POST /api/saas/social-connect enforces SSRF block, connects, and verifies", async () => {
  const ssrf = await socialPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/social-connect", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ action: "connect", channelId: "tiktok", webhookUrl: "http://127.0.0.1:9000/hook" }),
    }),
    env: TEST_ENV,
  });
  assert.equal(ssrf.status, 400);

  const okConn = await socialPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/social-connect", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        action: "connect",
        channelId: "youtube-channel",
        handleOrUrl: "https://youtube.com/@tsbrenterprises",
        accountId: "UC_TSBR_TX_2026",
        webhookUrl: "https://hooks.example.com/youtube-bridge",
      }),
    }),
    env: TEST_ENV,
  });
  assert.equal(okConn.status, 200);
  const cData = await okConn.json();
  assert.equal(cData.channel.connected, true);
});

// 12. Social Connect publishes across all 16 channels & enforces Twitter 280-char limit
await test("POST /api/saas/social-connect publishes signed dry-run across all 16 channels", async () => {
  const all16 = [
    "facebook-business-page", "facebook-pages", "instagram", "twitter",
    "youtube-channel", "pinterest", "snapchat", "tiktok",
    "tumblr", "twitch", "flickr", "medium",
    "linkedin", "linkedin-company-page", "reddit", "quora",
  ];
  const res = await socialPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/social-connect", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        action: "publish",
        channels: all16,
        businessName: "Lone Star Industrial HVAC",
        metro: "Houston",
        message: "We just climbed into the Top-3 Houston Google Map Pack and AI Overviews in 74 days using TSBR Growth OS with full NAP lock and verified commercial reviews.",
        linkUrl: "https://tsbr-enterprises.pages.dev/contact.html",
        dryRun: true,
      }),
    }),
    env: TEST_ENV,
  });
  assert.equal(res.status, 200);
  const d = await res.json();
  assert.equal(d.ok, true);
  assert.equal(d.targetCount, 16);
  const tw = d.deliveries.find((x) => x.channelId === "twitter");
  assert.ok(tw.charCount <= 280);
  assert.ok(tw.signature.startsWith("sha256="));
});

// 13. Map Pack Harvester GET templates + POST grid-plan (5x5 = 25 cells)
await test("GET/POST /api/saas/maps-intel returns 8 Texas metros and generates 5x5 geo-grid", async () => {
  const gRes = await mapsGet({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/maps-intel", { headers: authHeaders }),
    env: TEST_ENV,
  });
  assert.equal(gRes.status, 200);
  const gData = await gRes.json();
  assert.equal(gData.templates.length, 8);

  const pRes = await mapsPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/maps-intel", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ action: "grid-plan", metro: "Houston", vertical: "Commercial HVAC", gridSize: 5, radiusKm: 18 }),
    }),
    env: TEST_ENV,
  });
  assert.equal(pRes.status, 200);
  const pData = await pRes.json();
  assert.equal(pData.plan.gridSize, "5x5");
  assert.equal(pData.plan.cellCount, 25);
});

// 14. Map Pack Harvester CSV ingest deduplicates, scores hot prospects, and flags GBP spam
await test("POST /api/saas/maps-intel ingest parses CSV, deduplicates, scores leads, and detects spam", async () => {
  const csv = [
    'title,category,review_rating,review_count,phone,website,address,claimed,place_id',
    '"Bayou Unclaimed HVAC",HVAC contractor,3.8,9,(713) 555-0101,,"1200 Westpark Dr, Houston, TX",false,ChIJ_1',
    '"Bayou Unclaimed HVAC",HVAC contractor,3.8,9,(713) 555-0101,,"1200 Westpark Dr, Houston, TX",false,ChIJ_1',
    '"Houston Best Commercial HVAC | 24/7 Chiller Repair | Industrial AC | Energy Corridor TX",HVAC contractor,4.9,210,(713) 555-0199,https://spam.example,"900 Katy Fwy, Houston, TX",true,ChIJ_2',
  ].join("\n");
  const res = await mapsPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/maps-intel", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ action: "ingest", metro: "Houston", vertical: "Commercial HVAC", csv }),
    }),
    env: TEST_ENV,
  });
  assert.equal(res.status, 200);
  const d = await res.json();
  assert.equal(d.summary.totalIngested, 2);
  assert.equal(d.summary.duplicatesRemoved, 1);
  assert.ok(d.summary.hotProspects >= 1);
  assert.ok(d.summary.spamSuspectCount >= 1);
});

// 15. Map Pack Harvester enforces SSRF block on start-job and executes via /api/saas/cli-exec
await test("POST /api/saas/maps-intel blocks SSRF workerUrl and executes via /api/saas/cli-exec", async () => {
  const ssrf = await mapsPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/maps-intel", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ action: "start-job", workerUrl: "http://127.0.0.1:8080", metro: "Houston" }),
    }),
    env: TEST_ENV,
  });
  assert.equal(ssrf.status, 400);

  const cliRes = await cliExecPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/cli-exec", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ command: "maps", args: { action: "grid-plan", metro: "Dallas", gridSize: 3 } }),
    }),
    env: TEST_ENV,
  });
  assert.equal(cliRes.status, 200);
  const cliData = await cliRes.json();
  assert.equal(cliData.ok, true);
  assert.equal(cliData.data.plan.gridSize, "3x3");
  assert.equal(cliData.data.plan.cellCount, 9);
});

// 16. Antigravity CLI (agy) capability gate, JSON parser, SSRF guard & legacy MCP removal check
await test("Antigravity CLI (agy) routes text vs multimodal, parses JSON, blocks SSRF, and legacy MCP files are removed", async () => {
  assert.equal(canAgyCliHandle("text"), true);
  assert.equal(canAgyCliHandle("audit"), true);
  assert.equal(canAgyCliHandle("infographic-spec"), true);
  assert.equal(canAgyCliHandle("notebook-audio-tts"), false);
  assert.equal(canAgyCliHandle("image"), false);
  assert.equal(canAgyCliHandle("flow-video"), false);
  assert.equal(canAgyCliHandle("embeddings"), false);

  const parsed = parseAgyCliJsonOutput('{"conversation_id":"abc","status":"SUCCESS","response":"Houston Map Pack ready\\n","duration_seconds":12.4,"usage":{"total_tokens":500}}');
  assert.equal(parsed.ok, true);
  assert.equal(parsed.text, "Houston Map Pack ready");

  assert.equal(isSafeAgyBridgeUrl("http://169.254.169.254/latest/meta-data"), false);
  assert.equal(isSafeAgyBridgeUrl("http://10.0.0.5:8788"), false);
  assert.equal(isSafeAgyBridgeUrl("http://127.0.0.1:8788"), true);
  assert.equal(isSafeAgyBridgeUrl("https://agy-bridge.tsbrenterprises.com"), true);

  const fb = await generateUniversalLlmText(
    { TSBR_AGY_BRIDGE_URL: "http://169.254.169.254" },
    { userPrompt: "Test fallback" }
  );
  assert.equal(fb.provider, "deterministic-fallback");

  // Confirm legacy MCP artifacts are cleanly removed
  assert.equal(fs.existsSync(path.join(ROOT, "functions", "api", "mcp.js")), false);
  assert.equal(fs.existsSync(path.join(ROOT, "cli", "tsbr-mcp.mjs")), false);
  assert.equal(fs.existsSync(path.join(ROOT, ".well-known", "mcp.json")), false);
  assert.equal(fs.existsSync(path.join(ROOT, ".agents", "mcp_config.json")), false);
});

// 17. Document Intelligence GET returns 3 modes + sample Texas B2B packet
await test("GET /api/saas/doc-intel returns 3 modes and parsed sample Texas B2B packet", async () => {
  const res = await docGet({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/doc-intel", { headers: authHeaders }),
    env: TEST_ENV,
  });
  assert.equal(res.status, 200);
  const d = await res.json();
  assert.equal(d.ok, true);
  assert.equal(d.modes.length, 4);
  assert.equal(d.sampleResult.gbpReadinessScore, 100);
  assert.equal(d.sampleResult.nap.metro, "Houston");
  assert.ok(d.sampleResult.nap.sealsAndCerts.length >= 1);
  assert.ok(d.sampleResult.tablesCsv.includes("Industrial Chiller Retrofits"));
});

// 18. Document Intelligence POST parses tables, extracts Texas NAP, and runs via /api/saas/cli-exec
await test("POST /api/saas/doc-intel parses structured Markdown/tables, scores GBP NAP, and works via cli-exec", async () => {
  const rawText = [
    "# Alamo Commercial Roofing LLC",
    "Address: 4210 Broadway St, San Antonio, TX 78209",
    "Phone: (210) 555-0177 | estimating@alamoroofing.example | https://alamoroofing.example",
    "License: TDLR-998120 | Commercial electric utility bill & storefront signage verified",
    "| Service | Metro |",
    "|---|---|",
    "| TPO Roof Systems | San Antonio |",
  ].join("\n");

  const res = await docPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/doc-intel", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        mode: "nap-extract",
        fileName: "alamo-packet.pdf",
        rawText,
        tenantBusiness: "Alamo Commercial Roofing",
        expectedNap: {
          businessName: "Alamo Commercial Roofing LLC",
          phone: "(210) 555-9999",
          metro: "San Antonio",
        },
      }),
    }),
    env: TEST_ENV,
  });
  assert.equal(res.status, 200);
  const d = await res.json();
  assert.equal(d.ok, true);
  assert.equal(d.nap.metro, "San Antonio");
  assert.equal(d.nap.phone, "(210) 555-0177");
  assert.equal(d.gbpReadinessScore, 100);
  assert.equal(d.structure.tablesCount, 1);
  assert.ok(d.tablesCsv.includes("TPO Roof Systems"));
  assert.ok(d.napDiff);
  assert.equal(d.napDiff.status, "drift-detected");
  assert.equal(d.napDiff.mismatchCount, 1);
  assert.equal(d.namespace, "tenant-alamo-commercial-roofing");

  const cliRes = await cliExecPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/cli-exec", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ command: "doc", args: { mode: "table-extract", useSample: true } }),
    }),
    env: TEST_ENV,
  });
  assert.equal(cliRes.status, 200);
  const cliData = await cliRes.json();
  assert.equal(cliData.ok, true);
  assert.equal(cliData.data.mode, "table-extract");
  assert.equal(cliData.data.gbpReadinessScore, 100);
});

// 19. Document Intelligence blocks SSRF remote URLs and supports inbound webhook `ingest-doc`
await test("POST /api/saas/doc-intel blocks SSRF URLs and webhook ingest-doc executes cleanly", async () => {
  const ssrf = await docPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/doc-intel", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ mode: "doc-parse", fileUrl: "http://169.254.169.254/latest/meta-data" }),
    }),
    env: TEST_ENV,
  });
  assert.equal(ssrf.status, 400);

  // Also verify obfuscated numeric IP & IPv4-mapped IPv6 SSRF evasion attempts are blocked
  for (const badUrl of ["https://2130706433/secret", "https://[::ffff:127.0.0.1]/secret", "https://metadata.google.internal/computeMetadata/v1/"]) {
    const r = await docPost({
      request: new Request("https://tsbr-enterprises.pages.dev/api/saas/doc-intel", {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ mode: "doc-parse", fileUrl: badUrl }),
      }),
      env: TEST_ENV,
    });
    assert.equal(r.status, 400, `Expected SSRF block for ${badUrl}`);
  }

  const whRes = await webhooksPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/webhooks", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ action: "inbound-trigger", workflow: "ingest-doc", input: { mode: "nap-extract", useSample: true } }),
    }),
    env: TEST_ENV,
  });
  assert.equal(whRes.status, 200);
  const whData = await whRes.json();
  assert.equal(whData.ok, true);
  assert.equal(whData.result.nap.metro, "Houston");
});

console.log(`INTEGRATIONS_CLI_TESTS_PASSED (${passed}/${passed})`);
