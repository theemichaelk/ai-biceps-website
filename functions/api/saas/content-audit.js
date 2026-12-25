/**
 * TSBR Growth OS — E-E-A-T & AI Overview Content Auditor (POST /api/saas/content-audit)
 * Runs SSRF-safe live HTML inspection across 5 E-E-A-T & AEO dimensions with
 * tiered TSBR AI rewrite synthesis.
 */

import { cors, json, requireSaasAuth, safeFetchExternal } from "./_auth.js";
import { generateGeminiText } from "./_gemini.js";
import { validatePublicHttpUrl } from "./verify-deliverable.js";

export async function onRequestOptions(context = {}) {
  return cors(new Response(null, { status: 204 }), context.request);
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const auth = await requireSaasAuth(request, env);
  if (!auth.ok) return auth.response;

  let body;
  try {
    body = await request.json();
  } catch {
    return cors(json({ ok: false, error: "Invalid JSON body" }, 400));
  }

  const targetUrl = String(body.url || "").trim();
  const metro = String(body.metro || "Texas").trim();
  let html = String(body.htmlSample || "");

  if (!html) {
    const check = validatePublicHttpUrl(targetUrl);
    if (!check.ok) {
      return cors(json({ ok: false, error: check.error }, 400));
    }
    try {
      const res = await safeFetchExternal(
        check.url,
        { headers: { "User-Agent": "TSBR-Content-Auditor/1.0" } },
        { allowHttp: true, allowLoopback: false }
      );
      if (!res.ok) {
        return cors(json({ ok: false, error: `Target URL returned HTTP ${res.status}` }, 502));
      }
      html = await res.text();
    } catch (err) {
      return cors(json({ ok: false, error: `Unable to fetch URL: ${err && err.message ? err.message : "network error"}` }, 502));
    }
  }

  const title = ((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "").replace(/\s+/g, " ").trim();
  const h1 = ((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const h2Count = (html.match(/<h2\b/gi) || []).length;
  const plainText = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const wordCount = plainText ? plainText.split(/\s+/).length : 0;

  const hasAeoBlock = /class=["'][^"']*aeo-answer[^"']*["']/i.test(html);
  const hasFaqSchema = /"FAQPage"/i.test(html);
  const hasLocalSchema = /LocalBusiness|Organization|Service|ProfessionalService/i.test(html);
  const hasMetrics = /(\+\d+%|\d+x|\d+\+ years|\d+ days|5\.0|4\.9)/i.test(plainText);
  const hasPhone = /\(\d{3}\)\s*\d{3}-\d{4}|\+1\d{10}/.test(plainText);
  const hasAuthor = /author|founder|mike kaswatuka|principal/i.test(plainText);
  const hasMetro = metro ? plainText.toLowerCase().includes(metro.toLowerCase()) : true;

  const dimensions = {
    experienceProof: Math.min(100, (hasMetrics ? 55 : 20) + (hasMetro ? 30 : 10) + (wordCount >= 350 ? 15 : 5)),
    expertiseDepth: Math.min(100, (h1 ? 30 : 0) + Math.min(40, h2Count * 10) + (wordCount >= 500 ? 30 : Math.round((wordCount / 500) * 30))),
    entityAuthority: Math.min(100, (hasLocalSchema ? 55 : 10) + (hasFaqSchema ? 35 : 5) + (title ? 10 : 0)),
    aeoSnippetReadiness: Math.min(100, (hasAeoBlock ? 50 : 15) + (hasFaqSchema ? 35 : 10) + (hasMetro ? 15 : 0)),
    trustSignals: Math.min(100, (hasPhone ? 40 : 10) + (hasAuthor ? 35 : 10) + (title && h1 ? 25 : 5)),
  };

  const compositeScore = Math.round(
    (dimensions.experienceProof +
      dimensions.expertiseDepth +
      dimensions.entityAuthority +
      dimensions.aeoSnippetReadiness +
      dimensions.trustSignals) /
      5
  );

  const upgrades = [];
  if (!hasAeoBlock) upgrades.push("Add a 45–60 word answer-first `.aeo-answer` summary directly under the primary H1.");
  if (!hasFaqSchema) upgrades.push("Inject `FAQPage` JSON-LD answering 3–5 commercial Texas buyer RFQ questions.");
  if (!hasLocalSchema) upgrades.push("Add unified `LocalBusiness` + `Service` JSON-LD with verified NAP and Texas `areaServed`.");
  if (!hasMetrics) upgrades.push("Add verifiable local B2B proof metrics (e.g., turnaround SLAs, Map Pack lift, or commercial project counts).");
  if (!hasAuthor) upgrades.push("Add a named principal/author attribution block with local Texas credentials to strengthen E-E-A-T.");
  if (!upgrades.length) upgrades.push("Page already meets core E-E-A-T and AEO benchmarks — refresh quarterly with newest client proof and reviews.");

  const aiAeo = await generateGeminiText(env, {
    tier: "deep",
    maxOutputTokens: 160,
    systemPrompt:
      "You are TSBR's seo-snippet-hunter. Write ONE crisp 45–60 word answer-first .aeo-answer summary paragraph engineered to win Google AI Overviews for this Texas B2B page. Plain text only.",
    userPrompt: `URL: ${targetUrl}\nMetro: ${metro}\nTitle: ${title}\nH1: ${h1}\nExcerpt: ${plainText.slice(0, 600)}`,
  });

  const recommendedAeoBlock =
    aiAeo ||
    `${h1 || title || "This Texas B2B specialist"} delivers verified commercial services across ${metro}, combining local corridor expertise, transparent RFQ scoping, and proven client reliability to help Texas businesses execute faster with zero guesswork.`;

  return cors(
    json({
      ok: true,
      engine: aiAeo ? "tsbr-deep-engine" : "tsbr-core",
      url: targetUrl,
      metro,
      title,
      h1,
      wordCount,
      compositeScore,
      dimensions,
      upgrades,
      recommendedAeoBlock,
    })
  );
}
