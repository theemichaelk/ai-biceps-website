import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const searchMod = await import(pathToFileURL(path.join(ROOT, "functions/api/search.js")).href);
const askMod = await import(pathToFileURL(path.join(ROOT, "functions/api/ask.js")).href);
const subscribeMod = await import(pathToFileURL(path.join(ROOT, "functions/api/subscribe.js")).href);

const indexBytes = fs.readFileSync(path.join(ROOT, "assets/data/search-index.json"), "utf8");
const mockEnv = {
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

// 1. GET /api/search returns ranked public results
{
  const res = await searchMod.onRequestGet({
    request: new Request("https://tsbrenterprises.com/api/search?q=Houston+Map+Pack&topK=4"),
    env: mockEnv,
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.ok(data.results.length >= 2, "Expected >=2 search results");
  const titles = data.results.map((r) => r.title.toLowerCase());
  assert.equal(new Set(titles).size, titles.length, "Search results must be deduplicated by title");
  for (const r of data.results) {
    assert.ok(!r.url.startsWith("knowledge/"), "Public search must never return knowledge/*");
  }
}

// 2. POST /api/ask returns grounded answer + citations
{
  const res = await askMod.onRequestPost({
    request: new Request("https://tsbrenterprises.com/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: "How do AI Overviews change traditional local SEO?" }),
    }),
    env: mockEnv,
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.ok(data.answer.length > 40);
  assert.ok(data.citations.length >= 1);
  assert.ok(data.suggestedAuditPrompt.includes("AI Overviews"));
}

// 3. POST /api/ask rejects empty question with 400
{
  const res = await askMod.onRequestPost({
    request: new Request("https://tsbrenterprises.com/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: "" }),
    }),
    env: mockEnv,
  });
  assert.equal(res.status, 400);
}

// 4. POST /api/subscribe rejects invalid email with 400
{
  const res = await subscribeMod.onRequestPost({
    request: new Request("https://tsbrenterprises.com/api/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "not-an-email" }),
    }),
    env: mockEnv,
  });
  assert.equal(res.status, 400);
}

console.log("PUBLIC_API_TESTS_PASSED (4/4)");
