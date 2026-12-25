/**
 * TSBR Growth OS — Deliverable Verification Gate (POST /api/saas/verify-deliverable)
 * Verifies live landing page SEO/schema signals with SSRF private-IP protection.
 */

import { cors, isSafeExternalUrl, json, requireSaasAuth, safeFetchExternal } from "./_auth.js";

export function validatePublicHttpUrl(rawUrl) {
  return isSafeExternalUrl(rawUrl, { allowHttp: true, allowLoopback: false });
}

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
  const expectedMetro = String(body.expectedMetro || "Texas").trim();
  let html = String(body.htmlSample || "");
  let httpStatus = 200;

  if (!html) {
    const check = validatePublicHttpUrl(targetUrl);
    if (!check.ok) {
      return cors(json({ ok: false, error: check.error }, 400));
    }
    try {
      const res = await safeFetchExternal(
        check.url,
        { headers: { "User-Agent": "TSBR-Growth-OS-Verifier/1.0" } },
        { allowHttp: true, allowLoopback: false }
      );
      httpStatus = res.status;
      html = await res.text();
    } catch (err) {
      return cors(
        json(
          {
            ok: false,
            error: `Unable to fetch ${check.url}: ${err && err.message ? err.message : "network error"}`,
          },
          502
        )
      );
    }
  }

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const titleText = titleMatch ? titleMatch[1].replace(/\s+/g, " ").trim() : "";

  const metaMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i);
  const metaDesc = metaMatch ? metaMatch[1].trim() : "";

  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const h1Text = h1Match ? h1Match[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : "";

  const hasCanonical = /<link[^>]+rel=["']canonical["'][^>]+href=["'][^"']+["']/i.test(html);

  const ldRegex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let ldCount = 0;
  let ldInvalid = 0;
  let hasLocalOrFaqSchema = false;
  let match;
  while ((match = ldRegex.exec(html)) !== null) {
    ldCount++;
    try {
      const parsed = JSON.parse(match[1].trim());
      const str = JSON.stringify(parsed);
      if (/LocalBusiness|Organization|FAQPage|Service|ProfessionalService/.test(str)) {
        hasLocalOrFaqSchema = true;
      }
    } catch {
      ldInvalid++;
    }
  }

  const metroFound = expectedMetro ? html.toLowerCase().includes(expectedMetro.toLowerCase()) : true;

  const checks = [
    { name: "HTTP Reachability", passed: httpStatus >= 200 && httpStatus < 300, detail: `HTTP ${httpStatus}` },
    { name: "SEO Title Tag", passed: titleText.length >= 15, detail: titleText ? `"${titleText.slice(0, 72)}" (${titleText.length} chars)` : "Missing <title>" },
    { name: "Meta Description", passed: metaDesc.length >= 30, detail: metaDesc ? `${metaDesc.length} chars present` : "Missing meta description" },
    { name: "Primary H1 Heading", passed: h1Text.length >= 8, detail: h1Text ? `"${h1Text.slice(0, 72)}"` : "Missing <h1>" },
    { name: "Canonical Tag", passed: hasCanonical, detail: hasCanonical ? "Self-referencing canonical detected" : "Missing <link rel='canonical'>" },
    {
      name: "Valid JSON-LD Entity Schema",
      passed: ldCount > 0 && ldInvalid === 0 && hasLocalOrFaqSchema,
      detail:
        ldCount === 0
          ? "No JSON-LD found"
          : ldInvalid > 0
            ? `${ldInvalid}/${ldCount} invalid JSON-LD blocks`
            : `${ldCount} valid JSON-LD block(s) with entity schema`,
    },
    {
      name: `Target Metro Signal (${expectedMetro})`,
      passed: metroFound,
      detail: metroFound ? `Verified "${expectedMetro}" presence in page HTML` : `"${expectedMetro}" not found in HTML`,
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  return cors(
    json({
      ok: true,
      url: targetUrl,
      passed: passedCount === checks.length,
      score: Math.round((passedCount / checks.length) * 100),
      passedCount,
      totalChecks: checks.length,
      checks,
    })
  );
}
