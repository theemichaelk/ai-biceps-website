/**
 * TSBR Growth OS — 4-Phase Ranking Drop Debugger (POST /api/saas/debug-trace)
 * Isolates Map Pack & local ranking drops systematically across 4 phases before
 * applying profile changes.
 */

import { cors, json, queryPineconeNamespace, requireSaasAuth } from "./_auth.js";
import { generateGeminiText } from "./_gemini.js";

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

  const businessName = String(body.businessName || "").trim();
  const metro = String(body.metro || "Arlington / DFW").trim();
  const symptom = String(body.symptom || "").trim();
  const recentChanges = String(body.recentChanges || "None reported").trim();

  if (!businessName || !symptom) {
    return cors(json({ ok: false, error: "Business name and ranking drop symptom are required." }, 400));
  }

  const combined = `${symptom} ${recentChanges}`.toLowerCase();
  const privNs = String((env && env.PINECONE_PRIVATE_NAMESPACE) || "internal-sops").trim();
  const sopHits = await queryPineconeNamespace(
    env,
    privNs,
    `ranking drop debugger systematic debugging ${symptom} ${recentChanges}`,
    3
  );

  // Rule-based primary root cause classifier
  let likelyRootCause =
    "Compounding GBP signal decay or competitor velocity surge in the local Map Pack radius.";
  if (/(suspend|verif|suite|address|pin|moved|name edit)/.test(combined)) {
    likelyRootCause =
      "GBP Trust Reset / Address or Category Edit Filter — recent address, suite, or name changes commonly trigger soft suppression or proximity filtering until NAP & verification signals re-align.";
  } else if (/(phone|tracking|number|nap|duplicate)/.test(combined)) {
    likelyRootCause =
      "NAP Consistency & Citation Drift — introducing an unaligned call-tracking number or conflicting suite/directory records splits Google entity authority.";
  } else if (/(redesign|website|schema|noindex|url|migrate)/.test(combined)) {
    likelyRootCause =
      "On-Page / Technical Schema Regression — recent site edits likely stripped city/service H1 relevance, broken canonicals, or invalid LocalBusiness JSON-LD.";
  }

  const phases = [
    {
      phase: "Phase 1 (Min 0–30)",
      title: "GBP Status, Suspension & Proximity Filter Check",
      status: /(suspend|suite|address|pin|category|name)/.test(combined) ? "HIGH PRIORITY" : "CHECK",
      checks: [
        "Confirm GBP dashboard shows Verified with zero pending Google-suggested edits.",
        `Check if a same-category competitor in ${metro} shares your office park/building (Possum filter).`,
        "Verify primary category and pin coordinates were not silently altered.",
      ],
    },
    {
      phase: "Phase 2 (Hr 1–4)",
      title: "NAP Consistency & Citation Drift Trace",
      status: /(phone|tracking|suite|address|nap|duplicate)/.test(combined) ? "HIGH PRIORITY" : "CHECK",
      checks: [
        "Match GBP Name, Address, Phone, and URL character-for-character against website footer and schema.",
        "If using call tracking, place tracking number as Primary GBP phone and real local number as Additional Phone.",
        "Audit Data Axle, Localeze, BBB, and Apple Business Connect for legacy duplicates.",
      ],
    },
    {
      phase: "Phase 3 (Hr 4–12)",
      title: "Website Indexation, Canonical & JSON-LD Regression",
      status: /(website|redesign|schema|noindex|url)/.test(combined) ? "HIGH PRIORITY" : "CHECK",
      checks: [
        "Confirm linked GBP landing page returns HTTP 200, indexable meta robots, and self-referencing canonical.",
        "Validate LocalBusiness + Service + FAQPage JSON-LD parses with 0 errors via /api/saas/verify-deliverable.",
        "Verify primary Texas city + B2B service keywords remain in <title>, H1, and first 100 words.",
      ],
    },
    {
      phase: "Phase 4 (Hr 12–24)",
      title: "Competitor Velocity & Spam Redressal Audit",
      status: "VERIFY",
      checks: [
        `Compare 30-day review velocity and weekly GBP post cadence against ${metro} top-3 leaders.`,
        "Document any competitor keyword-stuffed names or fake virtual-office pins for Google Business Redressal.",
        "Schedule Day-7, Day-14, and Day-30 7x7 geogrid re-scans to confirm recovery.",
      ],
    },
  ];

  const recoverySteps = [
    "Freeze all ad-hoc GBP edits until Phase 1–2 evidence is logged (never stack edits during a trust reset).",
    "Re-align exact NAP across GBP, website footer, LocalBusiness JSON-LD, and top 15 Tier-1 directories.",
    "Run /api/saas/verify-deliverable on the linked landing page to confirm HTTP 200, canonical, H1, and valid JSON-LD.",
    `Restart weekly ${metro} GBP authority posts + verified B2B review velocity and measure 7x7 geogrid recovery at Day 14.`,
  ];

  const geminiBrief = await generateGeminiText(env, {
    systemPrompt:
      "You are TSBR Enterprises' Systematic Local SEO Debugger. Give a concise 3-sentence root-cause diagnosis grounded in TSBR's 4-phase ranking drop SOP. Be direct and clinical.",
    userPrompt:
      `Client: ${businessName} (${metro})\nSymptom: ${symptom}\nRecent Changes: ${recentChanges}\nInitial Classification: ${likelyRootCause}`,
    maxOutputTokens: 240,
  });

  return cors(
    json({
      ok: true,
      engine: geminiBrief ? "tsbr-intelligence" : sopHits.length ? "tsbr-vector" : "tsbr-core",
      businessName,
      metro,
      symptom,
      likelyRootCause: geminiBrief || likelyRootCause,
      phases,
      recoverySteps,
      sopSources: sopHits.map((h) => ({ title: h.title, playbookId: h.playbookId || h.url })),
    })
  );
}
