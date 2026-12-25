/**
 * TSBR Growth OS Universal Multimodal AI Router.
 * Connects Google Gemini Arsenal (Gemini 3.5 Flash-Lite, Gemini 4 Neon/Carbon/Hydrogen,
 * Gemini 3.8 Flash TTS Audio, Nano Banana 3), OpenRouter (430+ models including Gemini 4,
 * Claude 5.5, GPT-6.2, Perplexity Sonar), fal.ai (Nano Banana, Flux, Video Flow, TTS),
 * plus optional OpenAI, Anthropic, and OpenAI-Compatible endpoints.
 * Supports agency server secrets (.env / Cloudflare) AND optional per-session client BYOK headers.
 */

import { generateGeminiText, resolveGeminiModel } from "./_gemini.js";
import { isSafeExternalUrl } from "./_auth.js";

export const AI_MODEL_ARSENAL = {
  text: [
    { id: "antigravity-cli:default", provider: "antigravity-cli", model: "default", label: "Antigravity CLI (agy) Headless (Primary Local Text Engine)", tier: "primary-cli" },
    { id: "gemini:gemini-3.5-flash-lite", provider: "gemini", model: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite (Direct Fast)", tier: "fast" },
    { id: "openrouter:google/gemini-4-neon", provider: "openrouter", model: "google/gemini-4-neon", label: "Gemini 4 Neon (via OpenRouter)", tier: "fast" },
    { id: "openrouter:google/gemini-4-carbon", provider: "openrouter", model: "google/gemini-4-carbon", label: "Gemini 4 Carbon (Deep Strategy)", tier: "deep" },
    { id: "gemini:gemini-4-hydrogen", provider: "gemini", model: "gemini-4-hydrogen", label: "Gemini 4 Hydrogen (Direct + Failover)", tier: "deep" },
    { id: "openrouter:anthropic/claude-sonnet-5.5", provider: "openrouter", model: "anthropic/claude-sonnet-5.5", label: "Claude Sonnet 5.5 (OpenRouter)", tier: "deep" },
    { id: "openrouter:openai/gpt-6.2-astra", provider: "openrouter", model: "openai/gpt-6.2-astra", label: "GPT-6.2 Astra (OpenRouter)", tier: "deep" },
    { id: "openrouter:perplexity/sonar-pro", provider: "openrouter", model: "perplexity/sonar-pro", label: "Perplexity Sonar Pro (Live Web Research)", tier: "deep" },
  ],
  audio: [
    { id: "gemini:gemini-3.8-flash-tts", provider: "gemini", model: "gemini-3.8-flash-tts", label: "Gemini 3.8 Flash TTS (Notebook Audio WAV)" },
    { id: "gemini:gemini-3.8-flash-lite-tts", provider: "gemini", model: "gemini-3.8-flash-lite-tts", label: "Gemini 3.8 Flash-Lite TTS (Fast Audio)" },
    { id: "fal:fal-ai/kokoro/american-english", provider: "fal", model: "fal-ai/kokoro/american-english", label: "fal.ai Kokoro Neural Voice" },
  ],
  image: [
    { id: "fal:fal-ai/flux/schnell", provider: "fal", model: "fal-ai/flux/schnell", label: "fal.ai Flux Schnell (Ultra-Fast HD)" },
    { id: "fal:fal-ai/nano-banana", provider: "fal", model: "fal-ai/nano-banana", label: "Nano Banana (via fal.ai)" },
    { id: "fal:fal-ai/flux-pro/v1.1", provider: "fal", model: "fal-ai/flux-pro/v1.1", label: "fal.ai Flux Pro v1.1 (Editorial)" },
    { id: "gemini:gemini-nano-banana-3", provider: "gemini", model: "gemini-nano-banana-3", label: "Gemini Nano Banana 3 (Direct + fal Failover)" },
  ],
  video: [
    { id: "fal:fal-ai/minimax/video-01", provider: "fal", model: "fal-ai/minimax/video-01", label: "fal.ai MiniMax Flow Video" },
    { id: "fal:fal-ai/kling-video/v1.6/standard/text-to-video", provider: "fal", model: "fal-ai/kling-video/v1.6/standard/text-to-video", label: "fal.ai Kling Motion Video" },
  ],
};

function maskSecret(val) {
  const s = String(val || "").trim();
  if (!s) return "";
  if (s.length <= 8) return "••••";
  return `${s.slice(0, 4)}••••${s.slice(-4)}`;
}

export function isSafeAgyBridgeUrl(rawUrl) {
  const s = String(rawUrl || "").trim();
  if (!s) return false;
  let u;
  try {
    u = new URL(s);
  } catch {
    return false;
  }
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const isLoopback = host === "127.0.0.1" || host === "localhost" || host === "::1";
  // Allow explicit loopback bridge over HTTP/HTTPS for local dev; require HTTPS public URL for remote bridges
  return isSafeExternalUrl(s, {
    allowHttp: isLoopback,
    allowLoopback: isLoopback,
  }).ok;
}

export function resolveEffectiveEnv(env, request = null) {
  const base = { ...(env || {}) };
  if (!request || !request.headers) return base;
  const gByok = String(request.headers.get("X-TSBR-Gemini-Key") || "").trim();
  const orByok = String(request.headers.get("X-TSBR-OpenRouter-Key") || "").trim();
  const falByok = String(request.headers.get("X-TSBR-Fal-Key") || "").trim();
  const bridgeUrl = String(request.headers.get("X-TSBR-Agy-Bridge-Url") || "").trim();
  const bridgeTok = String(request.headers.get("X-TSBR-Agy-Bridge-Token") || "").trim();
  if (gByok) {
    base.GEMINI_API_KEY = gByok;
    base._byokGemini = true;
  }
  if (orByok) {
    base.OPENROUTER_API_KEY = orByok;
    base._byokOpenRouter = true;
  }
  if (falByok) {
    base.FAL_KEY = falByok;
    base._byokFal = true;
  }
  if (bridgeUrl && isSafeAgyBridgeUrl(bridgeUrl)) {
    base.TSBR_AGY_BRIDGE_URL = bridgeUrl;
    base._byokAgyBridge = true;
  }
  if (bridgeTok) {
    base.TSBR_AGY_BRIDGE_TOKEN = bridgeTok;
  }
  return base;
}

export function describeLlmProviders(env, request = null) {
  const e = resolveEffectiveEnv(env, request);
  const bridgeConfigured = Boolean(e.TSBR_AGY_BRIDGE_URL && isSafeAgyBridgeUrl(e.TSBR_AGY_BRIDGE_URL));
  const providers = [
    {
      id: "antigravity-cli",
      label: "Google Antigravity CLI (agy) Headless (Primary Text Engine)",
      configured: bridgeConfigured,
      source: e._byokAgyBridge ? "client-byok" : bridgeConfigured ? "local-bridge" : "local-cli-only",
      keyPreview: bridgeConfigured ? "BRIDGE-ON" : "",
      defaultModel: String(e.TSBR_AGY_MODEL || "antigravity-default").trim(),
      capabilities: ["text", "infographic-spec", "audio-script", "maps-gap-brief", "social-copy"],
      envVars: ["TSBR_AGY_BRIDGE_URL", "TSBR_AGY_BRIDGE_TOKEN", "TSBR_AGY_MODEL", "TSBR_AGY_EFFORT"],
      role: "primary-text-cli",
    },
    {
      id: "gemini",
      label: "Google Gemini Arsenal",
      configured: Boolean(e.GEMINI_API_KEY),
      source: e._byokGemini ? "client-byok" : e.GEMINI_API_KEY ? "agency-vault" : "unconfigured",
      keyPreview: maskSecret(e.GEMINI_API_KEY),
      defaultModel: resolveGeminiModel(e, "fast"),
      deepModel: resolveGeminiModel(e, "deep"),
      ttsModel: String(e.GEMINI_TTS_MODEL || "gemini-3.8-flash-tts").trim(),
      imageModel: String(e.GEMINI_IMAGE_MODEL || "gemini-nano-banana-3").trim(),
      capabilities: ["text", "notebook-audio-tts", "nano-banana-image", "infographic-spec"],
      envVars: ["GEMINI_API_KEY", "GEMINI_MODEL", "GEMINI_TTS_MODEL", "GEMINI_IMAGE_MODEL"],
      role: "primary",
    },
    {
      id: "openrouter",
      label: "OpenRouter (Gemini 4 / Claude / GPT / Perplexity)",
      configured: Boolean(e.OPENROUTER_API_KEY),
      source: e._byokOpenRouter ? "client-byok" : e.OPENROUTER_API_KEY ? "agency-vault" : "unconfigured",
      keyPreview: maskSecret(e.OPENROUTER_API_KEY),
      defaultModel: String(e.OPENROUTER_MODEL || "google/gemini-4-neon").trim(),
      deepModel: String(e.OPENROUTER_DEEP_MODEL || "google/gemini-4-carbon").trim(),
      capabilities: ["text", "gemini-4-neon", "gemini-4-carbon", "deep-research", "multi-model-failover"],
      envVars: ["OPENROUTER_API_KEY", "OPENROUTER_MODEL", "OPENROUTER_DEEP_MODEL"],
      role: "multi-model-gateway",
    },
    {
      id: "fal",
      label: "fal.ai Multimodal Studio (Nano Banana / Flux / Flow Video)",
      configured: Boolean(e.FAL_KEY),
      source: e._byokFal ? "client-byok" : e.FAL_KEY ? "agency-vault" : "unconfigured",
      keyPreview: maskSecret(e.FAL_KEY),
      defaultModel: "fal-ai/flux/schnell",
      capabilities: ["nano-banana-image", "flux-image", "flow-video", "kokoro-tts"],
      envVars: ["FAL_KEY"],
      role: "creative-media",
    },
    {
      id: "openai",
      label: "OpenAI Direct (Optional)",
      configured: Boolean(e.OPENAI_API_KEY),
      source: e.OPENAI_API_KEY ? "agency-vault" : "unconfigured",
      keyPreview: maskSecret(e.OPENAI_API_KEY),
      defaultModel: String(e.OPENAI_MODEL || "gpt-4o-mini").trim(),
      capabilities: ["text"],
      envVars: ["OPENAI_API_KEY", "OPENAI_MODEL"],
      role: "optional-fallback",
    },
    {
      id: "anthropic",
      label: "Anthropic Direct (Optional)",
      configured: Boolean(e.ANTHROPIC_API_KEY),
      source: e.ANTHROPIC_API_KEY ? "agency-vault" : "unconfigured",
      keyPreview: maskSecret(e.ANTHROPIC_API_KEY),
      defaultModel: String(e.ANTHROPIC_MODEL || "claude-3-5-sonnet-latest").trim(),
      capabilities: ["text"],
      envVars: ["ANTHROPIC_API_KEY", "ANTHROPIC_MODEL"],
      role: "optional-fallback",
    },
  ];
  const activeProviders = providers.filter((p) => p.configured).map((p) => p.id);
  return {
    primary: activeProviders[0] || "deterministic-fallback",
    activeCount: activeProviders.length,
    activeProviders,
    providers,
    arsenal: AI_MODEL_ARSENAL,
  };
}

async function callOpenAiStyle(baseUrl, apiKey, model, { systemPrompt, userPrompt, maxOutputTokens, temperature, extraHeaders = {} }) {
  const endpoint = `${String(baseUrl).replace(/\/+$/, "")}/chat/completions`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      ...extraHeaders,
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
}

async function callAnthropic(apiKey, model, { systemPrompt, userPrompt, maxOutputTokens, temperature }) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      system: systemPrompt,
      max_tokens: maxOutputTokens,
      temperature,
      messages: [{ role: "user", content: userPrompt }],
    }),
  });
  if (!res.ok) return null;
  const data = await res.json();
  const parts = Array.isArray(data && data.content) ? data.content : [];
  const txt = parts.map((p) => (p && p.text) || "").join("").trim();
  return txt || null;
}

async function callAgyCliBridge(baseUrl, token, model, { systemPrompt, userPrompt, taskType = "text", timeoutMs = 12000 }) {
  if (!isSafeAgyBridgeUrl(baseUrl)) return null;
  const endpoint = `${String(baseUrl).replace(/\/+$/, "")}/v1/generate`;
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const hdrs = { "Content-Type": "application/json", Accept: "application/json" };
    if (token) hdrs.Authorization = `Bearer ${token}`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: hdrs,
      signal: controller ? controller.signal : undefined,
      body: JSON.stringify({
        systemPrompt,
        userPrompt,
        model: model && model !== "default" ? model : "",
        taskType,
        timeoutMs,
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const txt = data && typeof data.text === "string" ? data.text.trim() : "";
    return txt ? { text: txt, model: data.model || model || "antigravity-default" } : null;
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function generateUniversalLlmText(
  env,
  {
    provider = "auto",
    model = "",
    tier = "fast",
    taskType = "text",
    systemPrompt = "You are TSBR Growth OS, an enterprise Texas B2B local SEO and AI Overview strategist.",
    userPrompt = "",
    maxOutputTokens = 720,
    temperature = 0.28,
  }
) {
  const e = env || {};
  let pref = String(provider || "auto").toLowerCase().trim();
  let explicitModel = String(model || "").trim();

  // Support combined format "antigravity-cli:default", "openrouter:google/gemini-4-neon", or "gemini:gemini-3.5-flash-lite"
  if (explicitModel.includes(":")) {
    const idx = explicitModel.indexOf(":");
    pref = explicitModel.slice(0, idx).toLowerCase();
    explicitModel = explicitModel.slice(idx + 1);
  }

  const hasSafeBridge = Boolean(e.TSBR_AGY_BRIDGE_URL && isSafeAgyBridgeUrl(e.TSBR_AGY_BRIDGE_URL));
  const cliPrefix = hasSafeBridge ? ["antigravity-cli"] : [];

  const order =
    pref === "auto"
      ? tier === "deep"
        ? [...cliPrefix, "openrouter", "gemini", "openai", "anthropic"]
        : [...cliPrefix, "gemini", "openrouter", "openai", "anthropic"]
      : [pref, ...cliPrefix, "openrouter", "gemini", "openai", "anthropic"].filter((v, i, arr) => arr.indexOf(v) === i);

  for (const p of order) {
    try {
      if (p === "antigravity-cli" && hasSafeBridge) {
        const cliModel = pref === "antigravity-cli" && explicitModel ? explicitModel : String(e.TSBR_AGY_MODEL || "default").trim();
        const bridgeRes = await callAgyCliBridge(
          e.TSBR_AGY_BRIDGE_URL,
          String(e.TSBR_AGY_BRIDGE_TOKEN || e.TSBR_SAAS_ACCESS_CODE || "").trim(),
          cliModel,
          { systemPrompt, userPrompt, taskType, timeoutMs: pref === "antigravity-cli" ? 45000 : 12000 }
        );
        if (bridgeRes && bridgeRes.text) {
          return { provider: "antigravity-cli", model: bridgeRes.model, text: bridgeRes.text };
        }
      }
      if (p === "openrouter" && e.OPENROUTER_API_KEY) {
        const orModel =
          pref === "openrouter" && explicitModel
            ? explicitModel
            : tier === "deep"
            ? String(e.OPENROUTER_DEEP_MODEL || "google/gemini-4-carbon").trim()
            : String(e.OPENROUTER_MODEL || "google/gemini-4-neon").trim();
        const text = await callOpenAiStyle("https://openrouter.ai/api/v1", e.OPENROUTER_API_KEY, orModel, {
          systemPrompt,
          userPrompt,
          maxOutputTokens,
          temperature,
          extraHeaders: {
            "HTTP-Referer": "https://tsbr-enterprises.pages.dev",
            "X-Title": "TSBR Growth OS",
          },
        });
        if (text) return { provider: "openrouter", model: orModel, text };
      }
      if (p === "gemini" && e.GEMINI_API_KEY) {
        const gModel = pref === "gemini" && explicitModel ? explicitModel : resolveGeminiModel(e, tier);
        const text = await generateGeminiText(e, {
          systemPrompt,
          userPrompt,
          maxOutputTokens,
          temperature,
          tier,
          explicitModel: gModel,
        });
        if (text) return { provider: "gemini", model: gModel, text };
      }
      if (p === "openai" && e.OPENAI_API_KEY) {
        const oModel = String(e.OPENAI_MODEL || "gpt-4o-mini").trim();
        const text = await callOpenAiStyle("https://api.openai.com/v1", e.OPENAI_API_KEY, oModel, {
          systemPrompt,
          userPrompt,
          maxOutputTokens,
          temperature,
        });
        if (text) return { provider: "openai", model: oModel, text };
      }
      if (p === "anthropic" && e.ANTHROPIC_API_KEY) {
        const aModel = String(e.ANTHROPIC_MODEL || "claude-3-5-sonnet-latest").trim();
        const text = await callAnthropic(e.ANTHROPIC_API_KEY, aModel, {
          systemPrompt,
          userPrompt,
          maxOutputTokens,
          temperature,
        });
        if (text) return { provider: "anthropic", model: aModel, text };
      }
    } catch (err) {
      console.error(`TSBR LLM Router (${p}) failed:`, err);
    }
  }
  return { provider: "deterministic-fallback", model: "tsbr-rules-v2", text: null };
}

/**
 * Synthesize real playable audio WAV for Notebook Audio Overviews via Gemini 3.8 Flash TTS
 * with automatic fal.ai Kokoro TTS fallback.
 */
export async function generateNotebookAudio(env, { script, voiceName = "Kore", model = "" }) {
  const e = env || {};
  const cleanScript = String(script || "").slice(0, 1800).trim();
  if (!cleanScript) return { ok: false, provider: "none", error: "Script is empty." };

  const ttsModel = String(model || e.GEMINI_TTS_MODEL || "gemini-3.8-flash-tts").replace(/^gemini:/, "").trim();

  // 1. Primary: Direct Gemini 3.8 Flash TTS (verified HTTP 200 -> audio/wav!)
  if (e.GEMINI_API_KEY && !String(model).startsWith("fal:")) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          ttsModel
        )}:generateContent?key=${encodeURIComponent(e.GEMINI_API_KEY)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: `Read this executive audio briefing clearly and naturally:\n\n${cleanScript}` }] }],
            generationConfig: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: voiceName || "Kore" },
                },
              },
            },
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const parts = (data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
        const audioPart = parts.find((p) => p && p.inlineData && p.inlineData.data);
        if (audioPart) {
          const mime = audioPart.inlineData.mimeType || "audio/wav";
          return {
            ok: true,
            provider: "gemini",
            model: ttsModel,
            mimeType: mime,
            audioDataUrl: `data:${mime};base64,${audioPart.inlineData.data}`,
          };
        }
      }
    } catch (err) {
      console.error("Gemini TTS failed:", err);
    }
  }

  // 2. Fallback: fal.ai Kokoro Neural Voice
  if (e.FAL_KEY) {
    try {
      const res = await fetch("https://fal.run/fal-ai/kokoro/american-english", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Key ${e.FAL_KEY}`,
        },
        body: JSON.stringify({ prompt: cleanScript.slice(0, 900), voice: "af_heart" }),
      });
      if (res.ok) {
        const data = await res.json();
        const url = (data && data.audio && data.audio.url) || data.audio_url || "";
        if (url) {
          return {
            ok: true,
            provider: "fal",
            model: "fal-ai/kokoro/american-english",
            mimeType: "audio/wav",
            audioUrl: url,
          };
        }
      }
    } catch (err) {
      console.error("fal.ai TTS fallback failed:", err);
    }
  }

  return { ok: false, provider: "browser-speech-fallback", model: "web-speech-api" };
}

/**
 * Generate high-resolution visuals & infographic artwork via Gemini Nano Banana 3 and fal.ai
 * (Flux Schnell / Nano Banana / Flux Pro v1.1) with automatic cross-provider failover.
 */
export async function generateCreativeImage(env, { prompt, model = "fal:fal-ai/flux/schnell", aspectRatio = "landscape_16_9" }) {
  const e = env || {};
  const cleanPrompt = String(prompt || "").slice(0, 1200).trim();
  if (!cleanPrompt) return { ok: false, error: "Image prompt is required." };

  const wantsGeminiFirst = String(model).startsWith("gemini:");

  // Option A: Direct Gemini Nano Banana 3
  if (wantsGeminiFirst && e.GEMINI_API_KEY) {
    const gImgModel = String(model).replace(/^gemini:/, "") || "gemini-nano-banana-3";
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          gImgModel
        )}:generateContent?key=${encodeURIComponent(e.GEMINI_API_KEY)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: cleanPrompt }] }],
            generationConfig: { responseModalities: ["IMAGE", "TEXT"] },
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const parts = (data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
        const imgPart = parts.find((p) => p && p.inlineData && p.inlineData.data);
        if (imgPart) {
          const mime = imgPart.inlineData.mimeType || "image/png";
          return {
            ok: true,
            provider: "gemini",
            model: gImgModel,
            imageUrl: `data:${mime};base64,${imgPart.inlineData.data}`,
          };
        }
      }
    } catch (err) {
      console.error("Gemini Nano Banana direct image failed:", err);
    }
  }

  // Option B: fal.ai synchronous generation (Flux Schnell, Nano Banana, Flux Pro)
  if (e.FAL_KEY) {
    const falModels = [];
    const reqModel = String(model).startsWith("fal:") ? String(model).replace(/^fal:/, "") : "fal-ai/flux/schnell";
    falModels.push(reqModel);
    if (reqModel !== "fal-ai/flux/schnell") falModels.push("fal-ai/flux/schnell");

    const sizeMap = {
      landscape_16_9: "landscape_16_9",
      square: "square_hd",
      portrait_9_16: "portrait_16_9",
    };
    const imgSize = sizeMap[aspectRatio] || "landscape_16_9";

    for (const fm of falModels) {
      try {
        const body =
          fm.includes("nano-banana")
            ? { prompt: cleanPrompt, aspect_ratio: aspectRatio === "portrait_9_16" ? "9:16" : aspectRatio === "square" ? "1:1" : "16:9", num_images: 1 }
            : { prompt: cleanPrompt, image_size: imgSize, num_images: 1, num_inference_steps: fm.includes("schnell") ? 4 : 24 };
        const res = await fetch(`https://fal.run/${fm}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Key ${e.FAL_KEY}`,
          },
          body: JSON.stringify(body),
        });
        if (res.ok) {
          const data = await res.json();
          const url =
            (data && data.images && data.images[0] && data.images[0].url) ||
            (data && data.image && data.image.url) ||
            "";
          if (url) {
            return {
              ok: true,
              provider: "fal",
              model: fm,
              imageUrl: url,
              width: (data.images && data.images[0] && data.images[0].width) || 1280,
              height: (data.images && data.images[0] && data.images[0].height) || 720,
            };
          }
        }
      } catch (err) {
        console.error(`fal.ai image (${fm}) failed:`, err);
      }
    }
  }

  return { ok: false, provider: "unconfigured", error: "No live image provider returned an image. Verify FAL_KEY or GEMINI_API_KEY." };
}

/**
 * Submit an async Google Flow / fal.ai motion video job to queue.fal.run.
 */
export async function submitFalVideoJob(env, { prompt, model = "fal-ai/minimax/video-01" }) {
  const e = env || {};
  if (!e.FAL_KEY) return { ok: false, error: "FAL_KEY not configured." };
  const falModel = String(model || "fal-ai/minimax/video-01").replace(/^fal:/, "").trim();
  try {
    const res = await fetch(`https://queue.fal.run/${falModel}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Key ${e.FAL_KEY}`,
      },
      body: JSON.stringify({ prompt: String(prompt || "").slice(0, 800) }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data.detail || `fal.ai queue HTTP ${res.status}` };
    return {
      ok: true,
      provider: "fal",
      model: falModel,
      status: data.status || "IN_QUEUE",
      requestId: data.request_id || "",
      statusUrl: data.status_url || "",
      responseUrl: data.response_url || "",
    };
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : "fal.ai video dispatch failed." };
  }
}

export async function pollFalJobStatus(env, { statusUrl, responseUrl }) {
  const e = env || {};
  if (!e.FAL_KEY) return { ok: false, error: "FAL_KEY not configured." };
  const sUrl = String(statusUrl || "").trim();
  const rUrl = String(responseUrl || "").trim();
  if (!sUrl.startsWith("https://queue.fal.run/")) {
    return { ok: false, error: "Invalid statusUrl (must begin with https://queue.fal.run/)." };
  }
  const stRes = await fetch(sUrl, { headers: { Authorization: `Key ${e.FAL_KEY}` } });
  const stData = await stRes.json().catch(() => ({}));
  if (stData.status === "COMPLETED" && rUrl.startsWith("https://queue.fal.run/")) {
    const outRes = await fetch(rUrl, { headers: { Authorization: `Key ${e.FAL_KEY}` } });
    const outData = await outRes.json().catch(() => ({}));
    return {
      ok: true,
      status: "COMPLETED",
      videoUrl: (outData && outData.video && outData.video.url) || outData.video_url || "",
      raw: outData,
    };
  }
  return { ok: true, status: stData.status || "IN_PROGRESS" };
}
