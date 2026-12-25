/**
 * TSBR Growth OS — 15-Point Socratic Audit Engine (POST /api/saas/audit-run)
 * Captures structured intake, scores 5 local SEO pillars, grounds findings in
 * TSBR Vector Brain `internal-sops`, synthesizes an executive Audit Spec,
 * and persists a snapshot to isolated `tenant-<slug>` memory.
 */

import {
  cors,
  json,
  queryPineconeNamespace,
  requireSaasAuth,
  toTenantNamespace,
  upsertPineconeTenantRecord,
} from "./_auth.js";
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
  const website = String(body.website || "").trim();
  const metro = String(body.metro || "Arlington / DFW").trim();
  const vertical = String(body.vertical || "Texas B2B Commercial Services").trim();
  const bottleneck = String(body.bottleneck || "Increase Top-3 Google Map Pack visibility and qualified RFQs").trim();

  if (!businessName || businessName.length < 2) {
    return cors(json({ ok: false, error: "Business name is required." }, 400));
  }

  const gbpClaimed = body.gbpClaimed !== false;
  const reviewCount = Math.max(0, parseInt(String(body.reviewCount ?? 15), 10) || 0);
  const postsPerMonth = Math.max(0, parseInt(String(body.postsPerMonth ?? 0), 10) || 0);
  const hasSchema = Boolean(body.hasSchema);
  const aiOverviewCited = Boolean(body.aiOverviewCited);

  // Score 5 core TSBR Local SEO pillars (0-100 each)
  const gbpVelocity = Math.min(100, (gbpClaimed ? 35 : 5) + Math.min(40, postsPerMonth * 12) + (reviewCount >= 25 ? 25 : Math.round(reviewCount)));
  const napCitations = Math.min(100, (gbpClaimed ? 45 : 15) + (website ? 25 : 5) + (hasSchema ? 20 : 0));
  const localOnPage = Math.min(100, (website ? 40 : 10) + (hasSchema ? 35 : 10) + (metro ? 15 : 0));
  const aiOverviewReadiness = Math.min(100, (aiOverviewCited ? 55 : 12) + (hasSchema ? 30 : 8) + (reviewCount >= 20 ? 15 : 5));
  const reviewTrust = Math.min(100, Math.round(Math.min(100, reviewCount * 2.2 + (gbpClaimed ? 18 : 0))));

  const pillars = {
    gbpVelocity,
    napCitations,
    localOnPage,
    aiOverviewReadiness,
    reviewTrust,
  };
  const overallScore = Math.round(
    (gbpVelocity + napCitations + localOnPage + aiOverviewReadiness + reviewTrust) / 5
  );

  const weakPillars = Object.entries(pillars)
    .sort((a, b) => a[1] - b[1])
    .slice(0, 3)
    .map(([k]) => formatPillarName(k));

  const priorityActions = buildPriorityActions({
    metro,
    vertical,
    gbpClaimed,
    reviewCount,
    postsPerMonth,
    hasSchema,
    aiOverviewCited,
  });

  const privNs = String((env && env.PINECONE_PRIVATE_NAMESPACE) || "internal-sops").trim();
  const sopHits = await queryPineconeNamespace(
    env,
    privNs,
    `${metro} ${vertical} GMB velocity AI overview audit ${bottleneck}`,
    3
  );

  const sopContext = sopHits.map((h) => `- [${h.title}] ${h.text}`).join("\n");
  const geminiSpec = await generateGeminiText(env, {
    systemPrompt:
      "You are Mike Kaswatuka's TSBR Enterprises Senior Texas B2B Local SEO Auditor. " +
      "Write a crisp, high-authority 15-point executive audit brief (3 concise paragraphs) grounded strictly in the provided TSBR SOP excerpts and client scores. " +
      "Avoid fluff. Give exact metro-specific Texas B2B recommendations.",
    userPrompt:
      `Client: ${businessName} (${vertical} in ${metro}, Texas)\n` +
      `Website: ${website || "Not provided"}\n` +
      `Overall Score: ${overallScore}/100 | Weakest Pillars: ${weakPillars.join(", ")}\n` +
      `Signals: GBP Claimed=${gbpClaimed}, Reviews=${reviewCount}, Monthly GBP Posts=${postsPerMonth}, JSON-LD Schema=${hasSchema}, AI Overview Cited=${aiOverviewCited}\n` +
      `Bottleneck: ${bottleneck}\n\nTSBR SOP Context:\n${sopContext || "Apply TSBR GMB Velocity System (Days 1-90) and 4-Pillar AI Overview Playbook."}`,
    maxOutputTokens: 460,
  });

  const executiveSpec =
    geminiSpec ||
    `${businessName} scored ${overallScore}/100 on the TSBR 15-Point Texas B2B Local SEO Audit for the ${metro} market (${vertical}). ` +
      `Your primary ranking gaps are ${weakPillars.join(", ")}. Addressing "${bottleneck}" starts with Phase 1 forensic GBP category & NAP alignment (Days 1–7), followed by 50+ commercial geo-relevant photos and 70+ Tier-1/B2B citations (Days 8–30).\n\n` +
      `To capture buyers researching ${vertical} vendors in Google AI Overviews and ChatGPT across ${metro}, TSBR recommends deploying unified LocalBusiness + Service + FAQPage JSON-LD, answer-first AEO summaries under primary H1 headings, and a weekly GBP posting + verified B2B review cadence targeting Top-3 Map Pack dominance within 74–90 days.`;

  const tenantNamespace = toTenantNamespace(businessName);
  const persisted = await upsertPineconeTenantRecord(env, tenantNamespace, {
    _id: `audit-${Date.now()}`,
    text: `Audit Spec for ${businessName} (${metro}, ${vertical}) — Score ${overallScore}/100. Weak pillars: ${weakPillars.join(", ")}. Bottleneck: ${bottleneck}. ${executiveSpec.slice(0, 700)}`,
    title: `${businessName} — 15-Point Local SEO Audit`,
    category: "tenant-audit",
    metro,
    url: website || "app/audit.html",
    updated: new Date().toISOString().slice(0, 10),
  });

  return cors(
    json({
      ok: true,
      engine: geminiSpec ? "tsbr-intelligence" : sopHits.length ? "tsbr-vector" : "tsbr-core",
      businessName,
      website,
      metro,
      vertical,
      tenantNamespace,
      persistedToBrain: persisted,
      overallScore,
      pillars,
      weakPillars,
      priorityActions,
      executiveSpec,
      sopSources: sopHits.map((h) => ({ title: h.title, playbookId: h.playbookId || h.url })),
    })
  );
}

function formatPillarName(key) {
  const map = {
    gbpVelocity: "GBP Velocity",
    napCitations: "NAP & Citations",
    localOnPage: "Local On-Page SEO",
    aiOverviewReadiness: "AI Overview Readiness",
    reviewTrust: "Review Trust & Velocity",
  };
  return map[key] || key;
}

function buildPriorityActions({ metro, vertical, gbpClaimed, reviewCount, postsPerMonth, hasSchema, aiOverviewCited }) {
  const actions = [];
  if (!gbpClaimed) {
    actions.push(`Immediately verify and claim your primary Google Business Profile in ${metro} with exact commercial primary + secondary categories.`);
  }
  if (postsPerMonth < 4) {
    actions.push(`Launch weekly GBP Authority Updates showcasing completed ${vertical} work across ${metro} corridors (currently ${postsPerMonth}/mo; target 4/mo).`);
  }
  if (reviewCount < 35) {
    actions.push(`Activate TSBR's B2B verified review velocity engine to build keyword-rich 5-star reviews with same-week owner responses (currently ${reviewCount} reviews).`);
  }
  if (!hasSchema || !aiOverviewCited) {
    actions.push(`Deploy unified LocalBusiness + Service + FAQPage JSON-LD and 50-word AEO summaries to earn Google AI Overview citations in ${metro}.`);
  }
  actions.push(`Audit and unify NAP across 70+ Tier-1 aggregators (Data Axle, Localeze, BBB, Texas trade directories) and run a 7x7 Map Pack geogrid baseline.`);
  return actions.slice(0, 5);
}
