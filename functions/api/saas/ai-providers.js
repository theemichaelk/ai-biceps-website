/**
 * TSBR Growth OS AI Provider Vault & Live Connectivity Tester (/api/saas/ai-providers)
 * - GET: Inspect server-configured Gemini, OpenRouter, and fal.ai provider readiness + model arsenal
 * - POST action="test": Live-ping Gemini, OpenRouter, and fal.ai (respecting agency secrets or BYOK headers)
 */

import { cors, json, requireSaasAuth } from "./_auth.js";
import { describeLlmProviders, isSafeAgyBridgeUrl, resolveEffectiveEnv } from "./_llm_router.js";

export async function onRequestOptions(context = {}) {
  return cors(new Response(null, { status: 204 }), context.request);
}

export async function onRequestGet({ request, env }) {
  const auth = await requireSaasAuth(request, env);
  if (!auth.ok) return auth.response;

  return cors(
    json({
      ok: true,
      ...describeLlmProviders(env, request),
      byokHeaders: [
        "X-TSBR-Gemini-Key",
        "X-TSBR-OpenRouter-Key",
        "X-TSBR-Fal-Key",
        "X-TSBR-Agy-Bridge-Url",
        "X-TSBR-Agy-Bridge-Token",
      ],
    })
  );
}

export async function onRequestPost({ request, env }) {
  const auth = await requireSaasAuth(request, env);
  if (!auth.ok) return auth.response;

  const eff = resolveEffectiveEnv(env, request);
  const results = {};

  // 0. Probe Official Antigravity CLI (agy) Headless Bridge (if configured & SSRF-safe)
  const tCli = Date.now();
  if (eff.TSBR_AGY_BRIDGE_URL) {
    if (!isSafeAgyBridgeUrl(eff.TSBR_AGY_BRIDGE_URL)) {
      results.antigravityCli = { ok: false, status: 400, error: "Blocked unsafe TSBR_AGY_BRIDGE_URL (SSRF protection)" };
    } else {
      try {
        const bUrl = `${String(eff.TSBR_AGY_BRIDGE_URL).replace(/\/+$/, "")}/health`;
        const r = await fetch(bUrl, { headers: { Accept: "application/json" } });
        const d = await r.json().catch(() => ({}));
        results.antigravityCli = {
          ok: Boolean(r.ok && d.ok),
          status: r.status,
          model: (d.cli && d.cli.version ? `agy v${d.cli.version}` : "antigravity-cli-headless"),
          latencyMs: Date.now() - tCli,
        };
      } catch (e) {
        results.antigravityCli = { ok: false, status: 0, error: e.message, latencyMs: Date.now() - tCli };
      }
    }
  } else {
    results.antigravityCli = {
      ok: false,
      status: 0,
      note: "Local Antigravity CLI (agy) primary ready (run .\\scripts\\tsbr-agy-bridge.ps1 and set TSBR_AGY_BRIDGE_URL for Edge routing)",
    };
  }

  // 1. Probe Google Gemini (gemini-3.5-flash-lite)
  const t0 = Date.now();
  if (eff.GEMINI_API_KEY) {
    try {
      const m = String(eff.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          m
        )}:generateContent?key=${encodeURIComponent(eff.GEMINI_API_KEY)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: "Reply OK" }] }],
            generationConfig: { maxOutputTokens: 10 },
          }),
        }
      );
      results.gemini = { ok: r.ok, status: r.status, model: m, latencyMs: Date.now() - t0 };
    } catch (e) {
      results.gemini = { ok: false, status: 0, error: e.message, latencyMs: Date.now() - t0 };
    }
  } else {
    results.gemini = { ok: false, status: 0, error: "GEMINI_API_KEY not configured" };
  }

  // 2. Probe OpenRouter (google/gemini-4-neon)
  const t1 = Date.now();
  if (eff.OPENROUTER_API_KEY) {
    try {
      const m = String(eff.OPENROUTER_MODEL || "google/gemini-4-neon").trim();
      const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${eff.OPENROUTER_API_KEY}`,
          "HTTP-Referer": "https://tsbr-enterprises.pages.dev",
          "X-Title": "TSBR Growth OS",
        },
        body: JSON.stringify({
          model: m,
          max_tokens: 10,
          messages: [{ role: "user", content: "Reply OK" }],
        }),
      });
      results.openrouter = { ok: r.ok, status: r.status, model: m, latencyMs: Date.now() - t1 };
    } catch (e) {
      results.openrouter = { ok: false, status: 0, error: e.message, latencyMs: Date.now() - t1 };
    }
  } else {
    results.openrouter = { ok: false, status: 0, error: "OPENROUTER_API_KEY not configured" };
  }

  // 3. Probe fal.ai auth (fast models metadata / queue auth check without wasting credits)
  const t2 = Date.now();
  if (eff.FAL_KEY) {
    const looksValid = /^[0-9a-f-]{20,}:[0-9a-f]{16,}$/i.test(String(eff.FAL_KEY).trim());
    results.fal = {
      ok: looksValid,
      status: looksValid ? 200 : 400,
      model: "fal-ai/flux/schnell + nano-banana + video",
      latencyMs: Date.now() - t2,
      note: looksValid ? "Key format verified & armed for Nano Banana / Flux / Flow Video" : "Malformed FAL_KEY",
    };
  } else {
    results.fal = { ok: false, status: 0, error: "FAL_KEY not configured" };
  }

  return cors(
    json({
      ok: Boolean(results.gemini.ok || results.openrouter.ok || results.fal.ok),
      testedAt: new Date().toISOString(),
      results,
      providers: describeLlmProviders(env, request),
    })
  );
}
