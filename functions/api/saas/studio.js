/**
 * TSBR Growth OS Multimodal AI Creative Studio (/api/saas/studio)
 * Powered by Google Gemini Arsenal (Gemini 3.5 Flash-Lite, Gemini 4 Neon/Carbon/Hydrogen,
 * Gemini 3.8 Flash TTS Notebook Audio, Nano Banana 3), OpenRouter, and fal.ai.
 *
 * Modes:
 * - "notebook-audio": 2-host Notebook Audio Overview script + playable Gemini 3.8 Flash TTS WAV
 * - "infographic": Notebook-style structured B2B Infographic Spec + optional Nano Banana / fal.ai visual
 * - "image": Direct Nano Banana / fal.ai Flux HD visual generation
 * - "flow-video": Google Flow scene-by-scene video storyboard + optional fal.ai async motion video job
 * - "flow-video-poll": Poll fal.ai async motion video status
 * - "deep-brief": Multi-model deep Texas B2B research & content brief (Gemini 4 / Claude / GPT / Perplexity)
 */

import { cors, json, requireSaasAuth } from "./_auth.js";
import {
  generateCreativeImage,
  generateNotebookAudio,
  generateUniversalLlmText,
  pollFalJobStatus,
  resolveEffectiveEnv,
  submitFalVideoJob,
} from "./_llm_router.js";

function extractJsonBlock(text) {
  if (!text) return null;
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : text.trim();
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    return null;
  }
}

function buildFallbackInfographicSpec(topic, businessName, metro) {
  return {
    title: `${businessName} — ${topic}`,
    subtitle: `${metro}, TX B2B Local Search & AI Overview Growth Blueprint`,
    badge: "TSBR NOTEBOOK INFOGRAPHIC",
    metrics: [
      { label: "Map Pack Velocity", value: "Top-3", note: "7x7 Geo-Grid Target" },
      { label: "Tier-1 Citations", value: "70+", note: "100% NAP Lock" },
      { label: "AI Overview Share", value: "3.4×", note: "Answer-First GEO" },
      { label: "Commercial RFQs", value: "+148%", note: "90-Day Pipeline Lift" },
    ],
    steps: [
      { num: "01", title: "Forensic Audit & Entity Lock", detail: `Resolve GBP category gaps, suite/NAP conflicts, and ${metro} service-area corridors.` },
      { num: "02", title: "GEO Schema & Corridor Silos", detail: "Deploy Organization, LocalBusiness, and FAQPage JSON-LD engineered for Google AI Overviews." },
      { num: "03", title: "Verified Reviews & Lead Velocity", detail: "Activate weekly geo-tagged GBP authority posts and high-intent commercial RFQ funnels." },
    ],
    bars: [
      { label: "GBP & Map Pack Signals", pct: 94 },
      { label: "AI Overview Citation Readiness", pct: 88 },
      { label: "NAP & B2B Directory Trust", pct: 91 },
      { label: "Corridor Landing Page Authority", pct: 85 },
    ],
    takeaway: `Execution discipline across Google Maps and AI Overviews compounds commercial inbound pipeline across ${metro}.`,
    visualPrompt: `Editorial dark obsidian and crimson architectural data infographic illustration representing ${topic} for ${businessName} in ${metro} Texas, ultra-clean minimalist enterprise aesthetic, no messy text, dramatic studio lighting`,
  };
}

export async function onRequestOptions(context = {}) {
  return cors(new Response(null, { status: 204 }), context.request);
}

export async function onRequestPost({ request, env }) {
  const auth = await requireSaasAuth(request, env);
  if (!auth.ok) return auth.response;

  let body;
  try {
    body = await request.json();
  } catch {
    return cors(json({ ok: false, error: "Invalid JSON body." }, 400));
  }

  const eff = resolveEffectiveEnv(env, request);
  const mode = String(body.mode || "infographic").trim().toLowerCase();
  const businessName = String(body.businessName || "Lone Star Industrial HVAC").trim();
  const metro = String(body.metro || "Houston").trim();
  const topic = String(body.topic || "Texas B2B Map Pack & AI Overview Dominance").trim();
  const sourceNotes = String(body.sourceNotes || "").trim().slice(0, 4000);
  const model = String(body.model || "").trim();

  // 1. NOTEBOOK AUDIO OVERVIEW MAKER (Script + Live Gemini 3.8 Flash TTS WAV!)
  if (mode === "notebook-audio") {
    const llmRes = await generateUniversalLlmText(eff, {
      model: model || "gemini:gemini-3.5-flash-lite",
      tier: "fast",
      maxOutputTokens: 520,
      temperature: 0.45,
      systemPrompt:
        "You are TSBR Notebook Audio Studio. Write a tight, engaging 110-140 word two-host executive audio briefing script (Alex and Jordan) summarizing Texas B2B Local SEO insights. Keep it crisp, spoken-word ready (no markdown bullets or asterisks), authoritative, and ending with a clear next action.",
      userPrompt: `Client: ${businessName} (${metro}, TX)\nTopic: ${topic}\nSource Notes: ${sourceNotes || "Focus on Top-3 Map Pack velocity, AI Overview schema citations, and B2B RFQ growth."}`,
    });

    const script =
      llmRes.text ||
      `Alex: Welcome to your TSBR Notebook Audio Briefing for ${businessName} in ${metro}. Today we are breaking down ${topic}. Jordan: The biggest unlock right now is locking your Google Business Profile categories, tightening NAP consistency across 70 plus Texas directories, and structuring answer-first schema so Google AI Overviews cite ${businessName} directly. Alex: Once those corridor pages and verified commercial reviews compound, ${businessName} captures high-intent RFQs without paying per click. Next step: launch your 90-day Map Pack sprint inside TSBR Growth OS.`;

    const synthesize = body.synthesizeAudio !== false;
    const audioRes = synthesize
      ? await generateNotebookAudio(eff, {
          script,
          voiceName: String(body.voiceName || "Kore").trim(),
          model: String(body.audioModel || "").trim(),
        })
      : { ok: false, provider: "script-only" };

    return cors(
      json({
        ok: true,
        mode: "notebook-audio",
        businessName,
        metro,
        topic,
        scriptProvider: llmRes.provider,
        scriptModel: llmRes.model,
        script,
        audio: audioRes,
      })
    );
  }

  // 2. NOTEBOOK INFOGRAPHIC MAKER (Gemini/OpenRouter Spec + Optional Nano Banana / fal.ai Visual)
  if (mode === "infographic") {
    const llmRes = await generateUniversalLlmText(eff, {
      model: model || "openrouter:google/gemini-4-neon",
      tier: "fast",
      maxOutputTokens: 780,
      temperature: 0.3,
      systemPrompt:
        'You are TSBR Notebook Infographic Architect. Return ONLY valid JSON with keys: "title", "subtitle", "badge", "metrics" (array of 4 objects: {label, value, note}), "steps" (array of 3 objects: {num, title, detail}), "bars" (array of 4 objects: {label, pct}), "takeaway", "visualPrompt". Keep all text concise, executive, and tailored to Texas B2B Local SEO.',
      userPrompt: `Create an executive Notebook Infographic spec.\nClient: ${businessName}\nMetro: ${metro}, TX\nTopic: ${topic}\nNotes: ${sourceNotes || "Highlight 15-point audit gaps, Map Pack velocity, AI Overview citations, and commercial ROI."}`,
    });

    const parsed = extractJsonBlock(llmRes.text);
    const fallback = buildFallbackInfographicSpec(topic, businessName, metro);
    const spec =
      parsed && parsed.title && Array.isArray(parsed.metrics) && Array.isArray(parsed.steps)
        ? {
            title: String(parsed.title),
            subtitle: String(parsed.subtitle || fallback.subtitle),
            badge: String(parsed.badge || "TSBR NOTEBOOK INFOGRAPHIC"),
            metrics: parsed.metrics.slice(0, 4),
            steps: parsed.steps.slice(0, 3),
            bars: Array.isArray(parsed.bars) && parsed.bars.length ? parsed.bars.slice(0, 4) : fallback.bars,
            takeaway: String(parsed.takeaway || fallback.takeaway),
            visualPrompt: String(parsed.visualPrompt || fallback.visualPrompt),
          }
        : fallback;

    let visual = null;
    if (body.generateVisual) {
      visual = await generateCreativeImage(eff, {
        prompt: spec.visualPrompt,
        model: String(body.imageModel || "fal:fal-ai/nano-banana"),
        aspectRatio: String(body.aspectRatio || "landscape_16_9"),
      });
    }

    return cors(
      json({
        ok: true,
        mode: "infographic",
        businessName,
        metro,
        provider: llmRes.provider,
        model: llmRes.model,
        spec,
        visual,
      })
    );
  }

  // 3. NANO BANANA & FAL.AI IMAGE STUDIO
  if (mode === "image") {
    const prompt = String(body.prompt || topic).trim();
    const imgRes = await generateCreativeImage(eff, {
      prompt,
      model: String(body.imageModel || model || "fal:fal-ai/flux/schnell"),
      aspectRatio: String(body.aspectRatio || "landscape_16_9"),
    });
    return cors(json({ ok: imgRes.ok, mode: "image", prompt, ...imgRes }, imgRes.ok ? 200 : 502));
  }

  // 4. GOOGLE FLOW VIDEO STORYBOARD + FAL.AI MOTION VIDEO
  if (mode === "flow-video") {
    const llmRes = await generateUniversalLlmText(eff, {
      model: model || "openrouter:google/gemini-4-neon",
      tier: "fast",
      maxOutputTokens: 700,
      temperature: 0.4,
      systemPrompt:
        'You are TSBR Google Flow Video Director. Return ONLY valid JSON with keys: "title", "durationSeconds", "hook", "videoPrompt" (concise cinematic prompt for fal.ai motion video), and "scenes" (array of 4 objects: {time, visual, camera, voiceover, caption}).',
      userPrompt: `Design a 30-second commercial B2B video storyboard.\nClient: ${businessName} (${metro}, TX)\nTopic: ${topic}\nNotes: ${sourceNotes || "Showcase local authority, industrial capability, and Top-3 Google Map Pack visibility."}`,
    });

    const parsed = extractJsonBlock(llmRes.text);
    const storyboard =
      parsed && Array.isArray(parsed.scenes)
        ? parsed
        : {
            title: `${businessName} — ${metro} Authority Reel`,
            durationSeconds: 30,
            hook: `Why ${metro} commercial buyers find ${businessName} first on Google Maps & AI Overviews.`,
            videoPrompt: `Cinematic architectural aerial pan over ${metro} Texas commercial skyline transitioning into high-tech obsidian and crimson data command center, moody studio lighting, 4k photorealistic`,
            scenes: [
              { time: "0:00–0:06", visual: `Drone push-in over ${metro} commercial corridor`, camera: "Smooth aerial dolly", voiceover: `When commercial buyers in ${metro} search right now, only the Top 3 win the call.`, caption: `TOP-3 IN ${metro.toUpperCase()}` },
              { time: "0:06–0:15", visual: "Obsidian KPI grid lighting up across 7x7 map pins", camera: "Slow macro pan", voiceover: `${businessName} locks verified NAP trust and AI Overview authority across every industrial zip code.`, caption: "7×7 MAP PACK VELOCITY" },
              { time: "0:15–0:24", visual: "Executive dashboard showing qualified commercial RFQ surge", camera: "Subtle push-in", voiceover: "Zero wasted ad spend. Compounding B2B pipeline every single month.", caption: "COMPOUNDING B2B RFQS" },
              { time: "0:24–0:30", visual: "TSBR crimson emblem lockup & call-to-action", camera: "Static bold lockup", voiceover: "Claim your 15-Point Texas SEO Audit today.", caption: "CLAIM YOUR 15-POINT AUDIT" },
            ],
          };

    let videoJob = null;
    if (body.dispatchVideo) {
      videoJob = await submitFalVideoJob(eff, {
        prompt: String(body.videoPrompt || storyboard.videoPrompt || topic),
        model: String(body.videoModel || "fal-ai/minimax/video-01"),
      });
    }

    return cors(
      json({
        ok: true,
        mode: "flow-video",
        provider: llmRes.provider,
        model: llmRes.model,
        storyboard,
        videoJob,
      })
    );
  }

  // 5. POLL FAL.AI MOTION VIDEO JOB
  if (mode === "flow-video-poll") {
    const poll = await pollFalJobStatus(eff, {
      statusUrl: body.statusUrl,
      responseUrl: body.responseUrl,
    });
    return cors(json(poll, poll.ok ? 200 : 400));
  }

  // 6. DEEP MULTI-MODEL STRATEGY BRIEF (Gemini 4 Carbon/Neon/Hydrogen, Claude, GPT, Perplexity)
  if (mode === "deep-brief") {
    const llmRes = await generateUniversalLlmText(eff, {
      model: model || "openrouter:google/gemini-4-carbon",
      tier: "deep",
      maxOutputTokens: 900,
      temperature: 0.3,
      systemPrompt:
        "You are TSBR Growth OS Principal AI Strategist. Deliver an executive, deeply structured Texas B2B SEO & AI Overview brief with concrete deliverables, schema recommendations, and measurable 30/60/90-day KPIs.",
      userPrompt: `Client: ${businessName} (${metro}, TX)\nObjective: ${topic}\nContext: ${sourceNotes || "Build a dominant multi-corridor local search and AI Overview moat."}`,
    });
    return cors(
      json({
        ok: true,
        mode: "deep-brief",
        provider: llmRes.provider,
        model: llmRes.model,
        content:
          llmRes.text ||
          `Executive Strategy Brief for ${businessName} (${metro}, TX): 1) Lock primary & secondary GBP categories with 7x7 grid benchmarks. 2) Deploy answer-first GEO service silos with LocalBusiness + FAQPage schema. 3) Compound B2B verified reviews & 70+ Tier-1 citations.`,
      })
    );
  }

  return cors(json({ ok: false, error: `Unknown studio mode '${mode}'.` }, 400));
}
