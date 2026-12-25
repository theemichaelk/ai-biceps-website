/**
 * Shared TSBR AI synthesis helper with Tiered Model Routing & OpenRouter Failover.
 * - tier "fast": high-throughput structured outputs (gemini-3.5-flash-lite -> OpenRouter google/gemini-4-neon)
 * - tier "deep": heavy strategic reasoning (OpenRouter google/gemini-4-carbon / Gemini 4 -> gemini-3.5-flash-lite)
 */

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_OPENROUTER_FAST = "google/gemini-4-neon";
const DEFAULT_OPENROUTER_DEEP = "google/gemini-4-carbon";

export function resolveGeminiModel(env, tier = "fast") {
  const fallback = String((env && env.GEMINI_MODEL) || DEFAULT_MODEL).trim() || DEFAULT_MODEL;
  if (tier === "deep") {
    return String((env && env.GEMINI_DEEP_MODEL) || fallback).trim() || fallback;
  }
  return String((env && env.GEMINI_FAST_MODEL) || fallback).trim() || fallback;
}

async function callOpenRouterFallback(env, { systemPrompt, userPrompt, maxOutputTokens, temperature, tier }) {
  if (!env || !env.OPENROUTER_API_KEY) return null;
  const model =
    tier === "deep"
      ? String(env.OPENROUTER_DEEP_MODEL || DEFAULT_OPENROUTER_DEEP).trim()
      : String(env.OPENROUTER_MODEL || DEFAULT_OPENROUTER_FAST).trim();
  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
        "HTTP-Referer": "https://tsbr-enterprises.pages.dev",
        "X-Title": "TSBR Growth OS",
      },
      body: JSON.stringify({
        model,
        temperature,
        max_tokens: maxOutputTokens,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const txt = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    return typeof txt === "string" && txt.trim() ? txt.trim() : null;
  } catch (err) {
    console.error("OpenRouter failover failed:", err);
    return null;
  }
}

export async function generateGeminiText(
  env,
  { systemPrompt, userPrompt, maxOutputTokens = 520, temperature = 0.25, tier = "fast", explicitModel = "" }
) {
  const e = env || {};
  const model = String(explicitModel || resolveGeminiModel(e, tier)).trim() || DEFAULT_MODEL;

  if (e.GEMINI_API_KEY) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(e.GEMINI_API_KEY)}`;

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature,
            maxOutputTokens,
          },
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const text =
          data &&
          data.candidates &&
          data.candidates[0] &&
          data.candidates[0].content &&
          data.candidates[0].content.parts &&
          data.candidates[0].content.parts.map((p) => p.text || "").join("").trim();
        if (text) return text;
      } else {
        const errTxt = await res.text().catch(() => "");
        console.error(`Gemini HTTP ${res.status} (${model}): ${errTxt.slice(0, 140)}`);
        // If deep/explicit Gemini model hit quota/demand, retry fast Gemini before OpenRouter
        if (model !== DEFAULT_MODEL) {
          const retryRes = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
              DEFAULT_MODEL
            )}:generateContent?key=${encodeURIComponent(e.GEMINI_API_KEY)}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                systemInstruction: { parts: [{ text: systemPrompt }] },
                contents: [{ role: "user", parts: [{ text: userPrompt }] }],
                generationConfig: { temperature, maxOutputTokens },
              }),
            }
          ).catch(() => null);
          if (retryRes && retryRes.ok) {
            const retryData = await retryRes.json().catch(() => null);
            const retryTxt =
              retryData &&
              retryData.candidates &&
              retryData.candidates[0] &&
              retryData.candidates[0].content &&
              retryData.candidates[0].content.parts &&
              retryData.candidates[0].content.parts.map((p) => p.text || "").join("").trim();
            if (retryTxt) return retryTxt;
          }
        }
      }
    } catch (err) {
      console.error("Gemini request failed:", err);
    }
  }

  // Automatic failover to OpenRouter (Gemini 4 Neon / Carbon) when configured
  return callOpenRouterFallback(e, { systemPrompt, userPrompt, maxOutputTokens, temperature, tier });
}
