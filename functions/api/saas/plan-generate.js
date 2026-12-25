/**
 * TSBR Growth OS — 90-Day Velocity Sprint Planner (POST /api/saas/plan-generate)
 * Converts client audit gaps + TSBR `internal-sops` into bite-sized executable
 * tasks with explicit verification checks.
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

  const businessName = String(body.businessName || "Your Texas B2B Company").trim();
  const metro = String(body.metro || "Arlington / DFW").trim();
  const vertical = String(body.vertical || "Commercial B2B Services").trim();
  const overallScore = Number(body.overallScore || 52);
  const weakPillars = Array.isArray(body.weakPillars) && body.weakPillars.length
    ? body.weakPillars
    : ["GBP Velocity", "AI Overview Readiness"];

  const privNs = String((env && env.PINECONE_PRIVATE_NAMESPACE) || "internal-sops").trim();
  const sopHits = await queryPineconeNamespace(
    env,
    privNs,
    `90-day onboarding sprint blueprint GBP velocity ${metro} ${vertical}`,
    3
  );

  const phases = [
    {
      phase: "Phase 1: Days 1–7",
      title: "Forensic Baseline & Suppression Fixes",
      goal: `Eliminate ranking suppressors and lock baseline Map Pack grid for ${businessName} in ${metro}.`,
      tasks: [
        {
          id: "p1-t1",
          title: `7x7 Map Pack Geogrid & Top-3 ${metro} Competitor Audit`,
          effort: "45 min",
          verificationCheck: "Baseline grid exported with primary & secondary categories of top-3 competitors documented.",
        },
        {
          id: "p1-t2",
          title: "GBP Primary/Secondary Category & Service Area Lock",
          effort: "30 min",
          verificationCheck: `Live GBP profile reflects verified ${vertical} categories and exact ${metro} service radius.`,
        },
        {
          id: "p1-t3",
          title: "Tier-1 NAP Consistency & Duplicate Listing Cleanup",
          effort: "60 min",
          verificationCheck: "Character-for-character NAP match confirmed across website footer, schema, Data Axle, and BBB.",
        },
      ],
    },
    {
      phase: "Phase 2: Days 8–30",
      title: "Structural Authority, Citations & AI Overview Layer",
      goal: "Build entity authority across GBP, commercial location pages, and 70+ citations.",
      tasks: [
        {
          id: "p2-t1",
          title: "50+ Geo-Relevant Commercial Photo Drop & GBP Services Catalog",
          effort: "90 min",
          verificationCheck: "50+ authentic fleet/site/team photos live and all core B2B services published on GBP.",
        },
        {
          id: "p2-t2",
          title: `Deploy ${metro} AEO Summary + LocalBusiness/Service/FAQPage JSON-LD`,
          effort: "60 min",
          verificationCheck: "Target URL passes /api/saas/verify-deliverable with 0 JSON-LD errors and active AEO summary.",
        },
        {
          id: "p2-t3",
          title: "70+ Tier-1 & Texas Industrial Directory Citation Silo",
          effort: "90 min",
          verificationCheck: "Submission log verified with zero conflicting suite numbers or legacy phone lines.",
        },
      ],
    },
    {
      phase: "Phase 3: Days 31–90",
      title: "Ongoing Velocity, Review Trust & AI Citation Defense",
      goal: `Lock Top-3 ${metro} Map Pack positions and recurring commercial RFQs within 74–90 days.`,
      tasks: [
        {
          id: "p3-t1",
          title: "Weekly GBP Authority Updates Tied to Regional Texas Projects",
          effort: "20 min/wk",
          verificationCheck: "12 consecutive weekly UTM-tagged GBP posts live with engagement metrics logged.",
        },
        {
          id: "p3-t2",
          title: "B2B Verified 5-Star Review Velocity Workflow",
          effort: "30 min/wk",
          verificationCheck: "4–8 new verified reviews/month with keyword-relevant same-week owner replies.",
        },
        {
          id: "p3-t3",
          title: "Competitor Spam Redressal & Day-60/90 AI Overview Citation Audit",
          effort: "45 min/mo",
          verificationCheck: "Monthly Map Pack spam check complete + AI Overview / ChatGPT vendor citation report delivered.",
        },
      ],
    },
  ];

  const geminiSummary = await generateGeminiText(env, {
    systemPrompt:
      "You are TSBR Enterprises' 90-Day Local SEO Sprint Architect. Write a sharp 3-sentence executive kickoff note summarizing the highest-leverage move for this Texas B2B client.",
    userPrompt:
      `Client: ${businessName} | Metro: ${metro} | Vertical: ${vertical} | Audit Score: ${overallScore}/100 | Priority Gaps: ${weakPillars.join(", ")}.`,
    maxOutputTokens: 200,
  });

  return cors(
    json({
      ok: true,
      engine: geminiSummary ? "tsbr-intelligence" : sopHits.length ? "tsbr-vector" : "tsbr-core",
      businessName,
      metro,
      vertical,
      overallScore,
      weakPillars,
      executiveNote:
        geminiSummary ||
        `With an audit baseline of ${overallScore}/100, ${businessName}'s fastest lift in ${metro} comes from closing ${weakPillars.join(" and ")} in Phase 1–2 before compounding weekly GBP velocity and review trust through Day 90.`,
      phases,
      sopSources: sopHits.map((h) => ({ title: h.title, playbookId: h.playbookId || h.url })),
    })
  );
}
