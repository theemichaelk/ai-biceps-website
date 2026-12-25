/**
 * TSBR Growth OS Full Admin Client Subscription Control API.
 * GET  /api/saas/subscriptions — returns canonical 4-tier plans, 6 active services,
 *      10 SaaS modules, and live client subscriptions (website signups + admin provisioned).
 * POST /api/saas/subscriptions — full Admin control: create, update (full edit + custom
 *      grants/revokes + custom rate + billing status), update-plan, toggle-status,
 *      regenerate-token, and archive — persisted live to TSBR Vector Brain (agency-subscriptions).
 */

import {
  requireSaasAuth,
  toTenantNamespace,
  queryPineconeNamespace,
  upsertPineconeTenantRecord,
  json,
  cors,
} from "./_auth.js";
import {
  hasD1,
  dbListSubscriptions,
  dbUpsertSubscription,
  recordAuditLog,
} from "./_db.js";
import {
  SUBSCRIPTION_PLANS,
  ACTIVE_SERVICES,
  SAAS_MODULES,
  ALL_FEATURES,
  getPlanById,
  computeSubscriptionPrice,
  getEntitlementSummary,
} from "./_catalog.js";

export const SEED_SUBSCRIPTIONS = [
  {
    id: "sub-lonestar-hvac",
    businessName: "Lone Star Industrial HVAC",
    contactName: "Marcus Alvarez",
    email: "ops@lonestarindustrialhvac.example",
    phone: "(713) 555-0194",
    website: "https://tsbrenterprises.com",
    metro: "Houston",
    vertical: "Commercial HVAC & Mechanical",
    branches: 4,
    planId: "multi-metro-growth",
    billingInterval: "monthly",
    customMonthlyRate: null,
    status: "active",
    billingStatus: "paid",
    tenantNamespace: "tenant-lone-star-industrial-hvac",
    portalToken: "TSBR-CL-LSHV26",
    customGrants: [],
    customRevokes: [],
    adminNotes: "Priority Houston Energy Corridor account.",
    createdAt: "2026-11-18T14:00:00.000Z",
    source: "seed-roster",
  },
  {
    id: "sub-metroplex-fab",
    businessName: "Metroplex Fabrication Co",
    contactName: "Rachel Boone",
    email: "growth@metroplexfab.example",
    phone: "(817) 555-0142",
    website: "https://tsbrenterprises.com",
    metro: "Arlington / DFW",
    vertical: "Industrial Manufacturing",
    branches: 1,
    planId: "local-velocity",
    billingInterval: "yearly",
    customMonthlyRate: null,
    status: "active",
    billingStatus: "paid",
    tenantNamespace: "tenant-metroplex-fabrication-co",
    portalToken: "TSBR-CL-MPFB26",
    customGrants: [],
    customRevokes: [],
    adminNotes: "Annual -20% single-metro velocity client.",
    createdAt: "2026-11-24T16:30:00.000Z",
    source: "seed-roster",
  },
  {
    id: "sub-brazos-logistics",
    businessName: "Brazos Statewide Freight & Logistics",
    contactName: "David Whitaker",
    email: "exec@brazosfreight.example",
    phone: "(214) 555-0178",
    website: "https://tsbrenterprises.com",
    metro: "Statewide",
    vertical: "B2B Logistics & Freight",
    branches: 14,
    planId: "enterprise-texas",
    billingInterval: "custom",
    customMonthlyRate: 4650,
    status: "active",
    billingStatus: "pending-payment",
    tenantNamespace: "tenant-brazos-statewide-freight-logistics",
    portalToken: "TSBR-CL-BZFL26",
    customGrants: [],
    customRevokes: [],
    adminNotes: "14-branch Texas corridor Enterprise SLA.",
    createdAt: "2026-10-12T10:15:00.000Z",
    source: "seed-roster",
  },
  {
    id: "sub-hillcountry-elec",
    businessName: "Hill Country Commercial Electrical",
    contactName: "Trevor Gaines",
    email: "audit@hillcountryelectrical.example",
    phone: "(512) 555-0163",
    website: "https://tsbrenterprises.com",
    metro: "Austin",
    vertical: "Commercial Electrical",
    branches: 1,
    planId: "starter-audit",
    billingInterval: "one-time",
    customMonthlyRate: null,
    status: "active",
    billingStatus: "paid",
    tenantNamespace: "tenant-hill-country-commercial-electrical",
    portalToken: "TSBR-CL-HCCE26",
    customGrants: [],
    customRevokes: [],
    adminNotes: "Starter 15-point audit lead ready for Local Velocity upgrade.",
    createdAt: "2026-12-02T09:20:00.000Z",
    source: "seed-roster",
  },
];

export function hydrateSubscription(sub) {
  const plan = getPlanById(sub.planId);
  const overrides = {
    customGrants: Array.isArray(sub.customGrants) ? sub.customGrants : [],
    customRevokes: Array.isArray(sub.customRevokes) ? sub.customRevokes : [],
  };
  const ent = getEntitlementSummary(plan.id, overrides);
  const pricing = computeSubscriptionPrice(
    plan.id,
    sub.billingInterval || plan.billingCycle,
    sub.customMonthlyRate,
    sub.branches || 1
  );

  return {
    ...sub,
    planId: plan.id,
    planName: plan.name,
    planBadge: plan.badge,
    billingStatus: sub.billingStatus || (plan.id === "starter-audit" ? "paid" : "pending-payment"),
    priceDisplay: pricing.display,
    monthlyRateDollars: pricing.amountDollars,
    customGrants: overrides.customGrants,
    customRevokes: overrides.customRevokes,
    unlockedServiceCount: ent.unlockedServiceCount,
    totalServiceCount: ent.totalServiceCount,
    unlockedFeatureCount: ent.unlockedCount,
    totalFeatureCount: ent.totalFeatureCount,
    unlockedModuleCount: ent.unlockedModuleCount,
    totalModuleCount: ent.totalModuleCount,
    unlockedServices: ent.services.filter((s) => s.unlocked).map((s) => s.id),
  };
}

function generatePortalToken(businessName) {
  const prefix = String(businessName || "TX")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase()
    .slice(0, 4)
    .padEnd(4, "X");
  const suffix = String(Date.now()).slice(-4);
  return `TSBR-CL-${prefix}${suffix}`;
}

export async function fetchLiveSubscriptions(env, includeArchived = false) {
  const map = new Map();
  for (const s of SEED_SUBSCRIPTIONS) {
    map.set(s.id, s);
  }

  // Primary ACID source: Cloudflare D1 (TSBR_DB)
  const d1Rows = await dbListSubscriptions(env, true);
  if (Array.isArray(d1Rows)) {
    for (const row of d1Rows) {
      if (row && row.id) {
        const seed = map.get(row.id) || {};
        map.set(row.id, {
          ...seed,
          ...row,
          phone: row.phone || seed.phone || "",
          website: row.website || seed.website || "https://tsbrenterprises.com",
          source: "tsbr-d1",
        });
      }
    }
  } else {
    // Fallback when TSBR_DB is not bound (unit tests / local vector-only)
    const hits = await queryPineconeNamespace(
      env,
      "agency-subscriptions",
      "TSBR client subscription plan active Texas",
      40
    );
    for (const h of hits) {
      const raw = h.text || "";
      const idx = raw.indexOf("JSON::");
      if (idx === -1) continue;
      try {
        const parsed = JSON.parse(raw.slice(idx + 6));
        if (parsed && parsed.id && parsed.businessName) {
          map.set(parsed.id, { ...parsed, source: "tsbr-vector" });
        }
      } catch {
        // Ignore malformed chunk
      }
    }
  }

  return Array.from(map.values())
    .filter((s) => includeArchived || s.status !== "archived")
    .sort((a, b) => String(b.updatedAt || b.createdAt || "").localeCompare(String(a.updatedAt || a.createdAt || "")))
    .map(hydrateSubscription);
}

export async function onRequestOptions(context = {}) {
  return cors(new Response(null, { status: 204 }), context.request);
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const auth = await requireSaasAuth(request, env);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const includeArchived = url.searchParams.get("archived") === "1";
  const subscriptions = await fetchLiveSubscriptions(env, includeArchived);

  return cors(
    json({
      ok: true,
      catalog: {
        plans: SUBSCRIPTION_PLANS,
        services: ACTIVE_SERVICES,
        modules: SAAS_MODULES,
        totalFeatures: ALL_FEATURES.length,
      },
      subscriptions,
      count: subscriptions.length,
    })
  );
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

  const action = String(body.action || "create").trim().toLowerCase();
  const businessName = String(body.businessName || "").trim();
  const plan = getPlanById(String(body.planId || "starter-audit").trim());

  if (!businessName && action === "create") {
    return cors(json({ ok: false, error: "Business name is required." }, 400));
  }

  // Merge with existing record when editing/updating/archiving/regenerating
  const existingList = await fetchLiveSubscriptions(env, true);
  const existing = body.id ? existingList.find((x) => x.id === body.id) : null;

  const finalBusiness = businessName || (existing && existing.businessName) || "";
  if (!finalBusiness) {
    return cors(json({ ok: false, error: "Subscription businessName or valid id is required." }, 400));
  }

  const slug = toTenantNamespace(finalBusiness).replace(/^tenant-/, "");
  const subId = String(body.id || (existing && existing.id) || `sub-${slug}`).trim();

  const billingInterval =
    plan.id === "starter-audit"
      ? "one-time"
      : plan.id === "enterprise-texas"
      ? body.billingInterval === "yearly"
        ? "yearly"
        : "custom"
      : body.billingInterval === "yearly"
      ? "yearly"
      : "monthly";

  let status = String(body.status || (existing && existing.status) || "active").trim();
  if (action === "toggle-status") {
    status = status === "paused" ? "active" : "paused";
  } else if (action === "archive") {
    status = "archived";
  }

  let portalToken = String(
    body.portalToken || (existing && existing.portalToken) || generatePortalToken(finalBusiness)
  ).trim();
  if (action === "regenerate-token") {
    portalToken = generatePortalToken(finalBusiness);
  }

  const customMonthlyRate =
    body.customMonthlyRate !== undefined && body.customMonthlyRate !== null && body.customMonthlyRate !== ""
      ? Number(body.customMonthlyRate)
      : existing && existing.customMonthlyRate
      ? existing.customMonthlyRate
      : null;

  const customGrants = Array.isArray(body.customGrants)
    ? body.customGrants
    : existing && Array.isArray(existing.customGrants)
    ? existing.customGrants
    : [];
  const customRevokes = Array.isArray(body.customRevokes)
    ? body.customRevokes
    : existing && Array.isArray(existing.customRevokes)
    ? existing.customRevokes
    : [];

  const nowIso = new Date().toISOString();
  const recordObj = {
    id: subId,
    businessName: finalBusiness,
    contactName: String(body.contactName || (existing && existing.contactName) || "Client Stakeholder").trim(),
    email: String(body.email || (existing && existing.email) || "").trim().toLowerCase(),
    phone: String(body.phone || (existing && existing.phone) || "").trim(),
    website: String(body.website || (existing && existing.website) || "https://tsbrenterprises.com").trim(),
    metro: String(body.metro || (existing && existing.metro) || "Arlington / DFW").trim(),
    vertical: String(body.vertical || (existing && existing.vertical) || "Commercial Contracting").trim(),
    branches: Math.max(1, Number(body.branches || (existing && existing.branches) || 1)),
    planId: plan.id,
    billingInterval,
    customMonthlyRate: Number.isFinite(customMonthlyRate) && customMonthlyRate > 0 ? customMonthlyRate : null,
    status,
    billingStatus: String(
      body.billingStatus ||
        (existing && existing.billingStatus) ||
        (plan.id === "starter-audit" ? "paid" : "pending-payment")
    ).trim(),
    tenantNamespace: (existing && existing.tenantNamespace) || toTenantNamespace(finalBusiness),
    portalToken,
    customGrants,
    customRevokes,
    adminNotes: String(
      body.adminNotes !== undefined ? body.adminNotes : (existing && existing.adminNotes) || ""
    ).trim(),
    createdAt: String((existing && existing.createdAt) || body.createdAt || nowIso),
    updatedAt: nowIso,
  };

  const persistedD1 = await dbUpsertSubscription(env, recordObj);

  const persisted = await upsertPineconeTenantRecord(env, "agency-subscriptions", {
    _id: `subscription-${subId}`,
    title: `${recordObj.businessName} — ${plan.name} (${recordObj.metro})`,
    url: `/app/admin.html?client=${encodeURIComponent(subId)}`,
    category: "client-subscription",
    metro: recordObj.metro,
    plan_id: plan.id,
    portal_token: recordObj.portalToken,
    text: `TSBR client subscription ${recordObj.businessName} plan ${plan.name} ${plan.id} metro ${recordObj.metro} token ${recordObj.portalToken} status ${recordObj.status} billing ${recordObj.billingStatus} JSON::${JSON.stringify(recordObj)}`,
  });

  await recordAuditLog(env, {
    eventType: `subscription.${action}`,
    actorRole: "agency-admin",
    actorId: "admin",
    targetType: "subscription",
    targetId: subId,
    status: "ok",
    httpStatus: 200,
    summary: `${action.toUpperCase()} subscription ${recordObj.businessName} (${plan.name}, status=${recordObj.status})`,
    meta: { planId: plan.id, metro: recordObj.metro, billingStatus: recordObj.billingStatus, persistedD1 },
  });

  let tenantInitialized = false;
  if (plan.tierRank >= 3 && status !== "archived") {
    tenantInitialized = await upsertPineconeTenantRecord(env, recordObj.tenantNamespace, {
      _id: `tenant-bootstrap-${subId}`,
      title: `${recordObj.businessName} Tenant Vector Brain Initialization`,
      url: `/app/index.html?client=${encodeURIComponent(subId)}&plan=${encodeURIComponent(plan.id)}`,
      category: "tenant-bootstrap",
      metro: recordObj.metro,
      text: `Dedicated TSBR Growth OS tenant namespace initialized for ${recordObj.businessName} (${recordObj.metro}, ${recordObj.vertical}) on ${plan.name} subscription with ${recordObj.branches} Texas location(s).`,
    });
  }

  const hydrated = hydrateSubscription(recordObj);
  const entitlements = getEntitlementSummary(plan.id, {
    customGrants: recordObj.customGrants,
    customRevokes: recordObj.customRevokes,
  });

  return cors(
    json({
      ok: true,
      action,
      storageEngine: hasD1(env) ? "tsbr-d1" : "tsbr-vector",
      persistedToD1: persistedD1,
      persistedToBrain: persisted,
      tenantInitialized,
      subscription: hydrated,
      entitlements,
      clientOfferUrl: `contact.html?plan=${encodeURIComponent(plan.id)}&billing=${encodeURIComponent(billingInterval)}&client=${encodeURIComponent(recordObj.businessName)}`,
      clientLoginUrl: `admin.html?mode=client&token=${encodeURIComponent(recordObj.portalToken)}`,
      workspaceLaunchUrl: `index.html?client=${encodeURIComponent(subId)}&plan=${encodeURIComponent(plan.id)}&biz=${encodeURIComponent(recordObj.businessName)}&metro=${encodeURIComponent(recordObj.metro)}`,
    }),
    request
  );
}
