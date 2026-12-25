/**
 * TSBR Growth OS Live Active Services Execution Engine.
 * POST /api/saas/service-execute — enforces subscription tier gating across all 6 active
 * TSBR services and 19 plan deliverables, retrieves matching SOPs from TSBR Vector Brain,
 * synthesizes tailored Texas B2B deliverables via TSBR Intelligence Core, and saves to tenant memory.
 */

import {
  requireSaasAuth,
  toTenantNamespace,
  queryPineconeNamespace,
  upsertPineconeTenantRecord,
  json,
  cors,
} from "./_auth.js";
import { generateGeminiText, resolveGeminiModel } from "./_gemini.js";
import {
  getPlanById,
  getServiceById,
  getFeatureById,
  canTierAccess,
  canClientAccessFeature,
} from "./_catalog.js";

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
    return cors(json({ ok: false, error: "Invalid JSON payload" }, 400));
  }

  const serviceId = String(body.serviceId || "").trim();
  const featureId = String(body.featureId || "").trim();
  const subscriptionTier = String(body.subscriptionTier || "starter-audit").trim();
  const adminOverride = Boolean(body.adminOverride);
  const businessName = String(body.businessName || "Texas B2B Client").trim();
  const metro = String(body.metro || "Arlington / DFW").trim();
  const vertical = String(body.vertical || "Commercial Contracting").trim();
  const website = String(body.website || "https://tsbrenterprises.com").trim();
  const branches = Math.max(1, Number(body.branches || 1));

  const feature = featureId ? getFeatureById(featureId) : null;
  const service = getServiceById(serviceId || (feature && feature.serviceId) || "");

  if (!service) {
    return cors(json({ ok: false, error: `Unknown TSBR service: ${serviceId}` }, 400));
  }

  const subscriptionStatus = String(body.subscriptionStatus || "active").trim();
  const customGrants = Array.isArray(body.customGrants) ? body.customGrants : [];
  const customRevokes = Array.isArray(body.customRevokes) ? body.customRevokes : [];
  const requiredTier = (feature && feature.minTier) || service.minTier;
  const currentPlan = getPlanById(subscriptionTier);
  const requiredPlan = getPlanById(requiredTier);

  if (!adminOverride && (subscriptionStatus === "paused" || subscriptionStatus === "cancelled")) {
    return cors(
      json(
        {
          ok: false,
          gated: true,
          error: `Subscription is currently ${subscriptionStatus}. Settle open billing or contact Agency Admin to reactivate active services.`,
          currentPlan: { id: currentPlan.id, name: currentPlan.name },
          upgradeRequired: {
            id: currentPlan.id,
            name: currentPlan.name,
            badge: currentPlan.badge,
            priceLabel: currentPlan.priceLabel,
            priceUnit: currentPlan.priceUnit,
          },
        },
        403
      )
    );
  }

  const entitled = feature
    ? canClientAccessFeature(currentPlan.id, feature, { customGrants, customRevokes })
    : canTierAccess(currentPlan.id, requiredPlan.id);

  if (!adminOverride && !entitled) {
    return cors(
      json(
        {
          ok: false,
          gated: true,
          error: `"${(feature && feature.label) || service.name}" requires the ${requiredPlan.name} (${requiredPlan.badge}) subscription or higher.`,
          currentPlan: { id: currentPlan.id, name: currentPlan.name },
          upgradeRequired: {
            id: requiredPlan.id,
            name: requiredPlan.name,
            badge: requiredPlan.badge,
            priceLabel: requiredPlan.priceLabel,
            priceUnit: requiredPlan.priceUnit,
          },
        },
        403
      )
    );
  }

  const deliverableTitle = (feature && feature.label) || service.name;
  const sopQuery = `${service.name} ${deliverableTitle} ${metro} ${vertical} Texas B2B`;
  const sopHits = await queryPineconeNamespace(env, "internal-sops", sopQuery, 3);
  const sopContext = sopHits
    .map((h) => `[${h.title}]: ${h.text.slice(0, 420)}`)
    .join("\n\n");

  const systemInstruction =
    "You are Mike Kaswatuka's TSBR Growth OS Senior Execution Strategist in Arlington, Texas. " +
    "Produce a crisp, client-ready operational deliverable for a Texas B2B subscription client. " +
    "Include: (1) Executive Action Summary, (2) 4 Concrete Deliverables/Steps for this sprint, " +
    "and (3) Measurable KPI & Verification Gate. Keep it under 240 words, practical, and zero fluff.";

  const prompt = `Active Service: ${service.name}
Specific Subscription Deliverable: ${deliverableTitle}
Client Plan Tier: ${currentPlan.name} (${currentPlan.badge})
Client Business: ${businessName}
Target Texas Metro: ${metro} (${branches} branch location(s))
Industry Vertical: ${vertical}
Website: ${website}

Grounded TSBR SOP Reference:
${sopContext || "Apply TSBR GMB Velocity System, 70+ Tier-1 NAP citations, unified JSON-LD, and 74-90 day Map Pack benchmarks."}`;

  const tier =
    requiredPlan.tierRank >= 3 || service.id === "ai-search-overviews" ? "deep" : "fast";
  const aiText = await generateGeminiText(env, {
    tier,
    systemPrompt: systemInstruction,
    userPrompt: prompt,
    maxOutputTokens: 520,
    temperature: 0.25,
  });

  const fallbackDeliverable = buildDeterministicDeliverable({
    service,
    deliverableTitle,
    currentPlan,
    businessName,
    metro,
    vertical,
    website,
    branches,
  });

  const deliverableText = aiText || fallbackDeliverable;
  const tenantNamespace = toTenantNamespace(businessName);

  const persistedToBrain = await upsertPineconeTenantRecord(env, tenantNamespace, {
    _id: `svc-${service.id}-${feature ? feature.id : "core"}-${Date.now()}`,
    title: `${businessName} — ${deliverableTitle} (${metro})`,
    url: `/app/${(feature && feature.appRoute) || service.appRoute}`,
    category: "service-deliverable",
    metro,
    service_id: service.id,
    plan_id: currentPlan.id,
    text: deliverableText.slice(0, 1200),
  });

  return cors(
    json({
      ok: true,
      engine: aiText ? "tsbr-intelligence-core" : "deterministic-sop",
      modelUsed: aiText ? resolveGeminiModel(env, tier) : "tsbr-deterministic",
      service: {
        id: service.id,
        name: service.name,
        category: service.category,
        appRoute: (feature && feature.appRoute) || service.appRoute,
        publicPage: service.publicPage,
      },
      feature: feature
        ? { id: feature.id, label: feature.label, minTier: feature.minTier }
        : null,
      subscription: {
        tierId: currentPlan.id,
        tierName: currentPlan.name,
        requiredTierId: requiredPlan.id,
        adminOverrideUsed: adminOverride && !canTierAccess(currentPlan.id, requiredPlan.id),
      },
      client: { businessName, metro, vertical, branches, tenantNamespace },
      persistedToBrain,
      deliverable: deliverableText,
      verificationChecks: [
        `Confirm ${deliverableTitle} is logged to ${tenantNamespace} with baseline ${metro} timestamp.`,
        `Verify live client page (${website}) passes TSBR Deliverable Verifier with 0 JSON-LD or NAP errors.`,
        `Deliver executive report to ${businessName} stakeholder under ${currentPlan.name} SLA.`,
      ],
      sopSources: sopHits.map((h) => ({ title: h.title, playbookId: h.playbookId })),
      executedAt: new Date().toISOString(),
    })
  );
}

function buildDeterministicDeliverable({
  service,
  deliverableTitle,
  currentPlan,
  businessName,
  metro,
  vertical,
  website,
  branches,
}) {
  return [
    `EXECUTIVE DELIVERABLE — ${deliverableTitle.toUpperCase()}`,
    `Client: ${businessName} | Market: ${metro}, TX (${branches} branch${branches > 1 ? "es" : ""}) | Plan: ${currentPlan.name}`,
    "",
    `1. Operational Execution (${service.name}):`,
    `- Benchmark ${businessName} (${website}) against the Top-3 commercial ${vertical} competitors in ${metro}.`,
    `- Deploy TSBR ${deliverableTitle} playbook using exact NAP parity, ${metro} corridor entities, and UTM attribution.`,
    `- Sync deliverables into isolated tenant memory (${toTenantNamespace(businessName)}) so every weekly sprint resumes in context.`,
    `- Schedule Mike Kaswatuka verification sign-off before pushing live client updates.`,
    "",
    `2. Verification Gate & KPI Target:`,
    `- Target 74–90 day Top-3 Google Map Pack lift, zero schema/canonical errors, and verified commercial RFQ tracking across ${metro}.`,
  ].join("\n");
}
