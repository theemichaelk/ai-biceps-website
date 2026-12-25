import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = path.resolve(import.meta.dirname, "..", "..");

const geminiMod = await import(pathToFileURL(path.join(ROOT, "functions/api/saas/_gemini.js")).href);
const verifyMod = await import(pathToFileURL(path.join(ROOT, "functions/api/saas/verify-deliverable.js")).href);
const teamMod = await import(pathToFileURL(path.join(ROOT, "functions/api/saas/team-run.js")).href);
const cannMod = await import(pathToFileURL(path.join(ROOT, "functions/api/saas/cannibalization-scan.js")).href);
const auditMod = await import(pathToFileURL(path.join(ROOT, "functions/api/saas/content-audit.js")).href);
const kbMod = await import(pathToFileURL(path.join(ROOT, "functions/api/saas/knowledge-search.js")).href);

const TEST_CODE = "TSBR-AGENTS-TEST-99";
const indexBytes = fs.readFileSync(path.join(ROOT, "assets/data/search-index.json"), "utf8");
const mockEnv = {
  TSBR_SAAS_ACCESS_CODE: TEST_CODE,
  GEMINI_FAST_MODEL: "gemini-3.5-flash-lite",
  GEMINI_DEEP_MODEL: "gemini-3.5-flash-lite",
  ASSETS: {
    async fetch(req) {
      const u = new URL(req.url);
      if (u.pathname === "/assets/data/search-index.json") {
        return new Response(indexBytes, { status: 200, headers: { "Content-Type": "application/json" } });
      }
      return new Response("Not Found", { status: 404 });
    },
  },
};

function authedPost(endpoint, body, code = TEST_CODE) {
  const headers = { "Content-Type": "application/json" };
  if (code) headers["X-TSBR-Access-Code"] = code;
  return new Request(`https://tsbrenterprises.com${endpoint}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

// 1. Tiered Model Routing helper resolves fast vs deep tiers
{
  assert.equal(typeof geminiMod.resolveGeminiModel, "function", "resolveGeminiModel must be exported");
  assert.equal(geminiMod.resolveGeminiModel(mockEnv, "fast"), "gemini-3.5-flash-lite");
  assert.equal(
    geminiMod.resolveGeminiModel({ GEMINI_DEEP_MODEL: "gemini-pro-custom", GEMINI_FAST_MODEL: "gemini-fast-custom" }, "deep"),
    "gemini-pro-custom"
  );
  assert.equal(
    geminiMod.resolveGeminiModel({ GEMINI_DEEP_MODEL: "gemini-pro-custom", GEMINI_FAST_MODEL: "gemini-fast-custom" }, "fast"),
    "gemini-fast-custom"
  );
}

// 2. SSRF Protection in verify-deliverable.js blocks localhost, private IPs, metadata IPs, and non-http schemes
{
  for (const badUrl of [
    "http://127.0.0.1/admin",
    "http://localhost:8080/",
    "http://169.254.169.254/latest/meta-data/",
    "http://10.0.0.1/internal",
    "http://192.168.1.5/router",
    "file:///etc/passwd",
  ]) {
    const res = await verifyMod.onRequestPost({
      request: authedPost("/api/saas/verify-deliverable", { url: badUrl }),
      env: mockEnv,
    });
    assert.equal(res.status, 400, `Expected 400 SSRF rejection for ${badUrl}, got ${res.status}`);
  }
}

// 3. POST /api/saas/team-run enforces 401 auth and runs preset squad in parallel
{
  const unauth = await teamMod.onRequestPost({
    request: authedPost("/api/saas/team-run", { teamId: "texas-launch" }, "BAD"),
    env: mockEnv,
  });
  assert.equal(unauth.status, 401);

  const res = await teamMod.onRequestPost({
    request: authedPost("/api/saas/team-run", {
      teamId: "texas-launch",
      businessName: "Brazos Industrial Supply",
      metro: "Houston",
      vertical: "Industrial Equipment & Supply",
      goal: "Launch Houston Energy Corridor landing page and weekly GBP velocity",
    }),
    env: mockEnv,
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.equal(data.team.id, "texas-launch");
  assert.equal(data.outputs.length, 4, "texas-launch must return 4 specialized agent outputs");
  for (const out of data.outputs) {
    assert.ok(out.agentId && out.role && out.modelTier && out.content.length > 40);
  }
}

// 4. POST /api/saas/cannibalization-scan surfaces overlapping page pairs with similarity scores & recommendations
{
  const res = await cannMod.onRequestPost({
    request: authedPost("/api/saas/cannibalization-scan", {
      scope: "location",
      threshold: 0.45,
    }),
    env: mockEnv,
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.ok(data.pagesScanned >= 5);
  assert.ok(Array.isArray(data.pairs));
  if (data.pairs.length > 0) {
    const p0 = data.pairs[0];
    assert.ok(p0.pageA && p0.pageB && typeof p0.similarity === "number" && p0.severity && p0.recommendation);
  }
}

// 5. POST /api/saas/content-audit scores E-E-A-T & AI Overview snippet readiness
{
  const res = await auditMod.onRequestPost({
    request: authedPost("/api/saas/content-audit", {
      url: "https://example.com/houston-industrial",
      metro: "Houston",
      htmlSample:
        '<!doctype html><html><head><title>Houston Industrial Supply | Brazos</title>' +
        '<meta name="description" content="Commercial industrial equipment supplier in Houston Energy Corridor with 24-hour dispatch.">' +
        '<script type="application/ld+json">{"@context":"https://schema.org","@type":"FAQPage","mainEntity":[{"@type":"Question","name":"Who serves Houston?","acceptedAnswer":{"@type":"Answer","text":"Brazos serves Houston."}}]}</script>' +
        '</head><body><h1>Houston Commercial Industrial Equipment Supplier</h1>' +
        '<p class="aeo-answer">Brazos Industrial Supply serves Houston Energy Corridor and Ship Channel contractors since 2012 with same-day commercial equipment delivery and verified 5-star reviews.</p>' +
        '<p>Founded by Mike Kaswatuka in Texas. Call (682) 358-3942. +420% client fulfillment speed.</p></body></html>',
    }),
    env: mockEnv,
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.ok(data.compositeScore >= 50 && data.compositeScore <= 100);
  assert.equal(Object.keys(data.dimensions).length, 5);
  assert.ok(Array.isArray(data.upgrades) && data.upgrades.length >= 1);
  assert.ok(data.recommendedAeoBlock.length > 40);
}

// 6. GET & POST /api/saas/knowledge-search (auth gate + stats + multi-namespace search + invalid namespace rejection)
{
  const unauthGet = await kbMod.onRequestGet({
    request: new Request("https://tsbrenterprises.com/api/saas/knowledge-search", { headers: { "X-TSBR-Access-Code": "WRONG" } }),
    env: mockEnv,
  });
  assert.equal(unauthGet.status, 401);

  const okGet = await kbMod.onRequestGet({
    request: new Request("https://tsbrenterprises.com/api/saas/knowledge-search", { headers: { "X-TSBR-Access-Code": TEST_CODE } }),
    env: mockEnv,
  });
  assert.equal(okGet.status, 200);
  const gData = await okGet.json();
  assert.equal(gData.ok, true);
  assert.equal(gData.verified, true);
  assert.ok(Array.isArray(gData.namespaces) && gData.namespaces.length >= 4);

  const badNs = await kbMod.onRequestPost({
    request: authedPost("/api/saas/knowledge-search", { query: "gbp", namespace: "../secret" }),
    env: mockEnv,
  });
  assert.equal(badNs.status, 400);

  const okPost = await kbMod.onRequestPost({
    request: authedPost("/api/saas/knowledge-search", { query: "cannibalization SEO specialist", namespace: "all-internal", topK: 4 }),
    env: mockEnv,
  });
  assert.equal(okPost.status, 200);
  const pData = await okPost.json();
  assert.equal(pData.ok, true);
  assert.ok(pData.results.length >= 1);
}

console.log("AGENTS_ORCHESTRATION_TESTS_PASSED (6/6)");
