/**
 * Canonical TSBR Enterprises Subscription Plans, Active Services,
 * Real SaaS Module Capabilities & Entitlement Matrix.
 * Shared across Client Sign-Up, Admin Control, Live Billing, and TSBR Growth OS (/app/).
 */

export const TIER_ORDER = [
  "starter-audit",
  "local-velocity",
  "multi-metro-growth",
  "enterprise-texas",
];

/**
 * Exact mapping of every real engine / module the TSBR Growth OS SaaS performs.
 */
export const SAAS_MODULES = [
  {
    id: "audit-wizard",
    name: "15-Point Socratic Audit Wizard",
    page: "audit.html",
    endpoint: "/api/saas/audit-run",
    minTier: "starter-audit",
    summary: "5-pillar Texas Local SEO Scorecard, Top-3 competitor gap spec, and tenant memory snapshot.",
  },
  {
    id: "velocity-planner",
    name: "90-Day GBP Velocity Planner",
    page: "planner.html",
    endpoint: "/api/saas/plan-generate",
    minTier: "local-velocity",
    summary: "3-phase verifiable 90-day Texas Map Pack & citation checklist with completion gates.",
  },
  {
    id: "parallel-workers",
    name: "3 Parallel SEO Execution Workers",
    page: "planner.html",
    endpoint: "/api/saas/worker-dispatch",
    minTier: "local-velocity",
    summary: "Simultaneous GBP authority post, FAQPage JSON-LD block, and B2B verified review script generator.",
  },
  {
    id: "drop-debugger",
    name: "4-Phase Ranking Drop Debugger",
    page: "debugger.html",
    endpoint: "/api/saas/debug-trace",
    minTier: "local-velocity",
    summary: "Forensic root-cause diagnosis for GBP suspensions, Possum filters, NAP drift, and Map Pack spam.",
  },
  {
    id: "url-verifier",
    name: "Live URL Deliverable Verifier",
    page: "debugger.html#verifier",
    endpoint: "/api/saas/verify-deliverable",
    minTier: "local-velocity",
    summary: "7-check Cloudflare Edge HTML, SEO Title, Meta, H1, Canonical, JSON-LD, and Texas metro gate.",
  },
  {
    id: "eeat-grader",
    name: "E-E-A-T & AI Overview Snippet Grader",
    page: "teams.html#content-audit",
    endpoint: "/api/saas/content-audit",
    minTier: "multi-metro-growth",
    summary: "5-dimension E-E-A-T scoring + Google AI Overview .aeo-answer snippet rewrite generator.",
  },
  {
    id: "agent-squads",
    name: "Multi-Agent SEO Squads (4 Squads · 10 Agents)",
    page: "teams.html",
    endpoint: "/api/saas/team-run",
    minTier: "multi-metro-growth",
    summary: "Parallel Texas Launch, AI Overview, Cannibalization Rescue, and B2B Lead Amplification squads.",
  },
  {
    id: "cannibalization-matrix",
    name: "Semantic Cannibalization Matrix",
    page: "teams.html#cannibalization",
    endpoint: "/api/saas/cannibalization-scan",
    minTier: "enterprise-texas",
    summary: "Live TSBR Vector Brain cosine similarity scan detecting overlapping Texas corridor pages.",
  },
  {
    id: "vector-brain-search",
    name: "Dedicated Tenant & Agency Vector Brain",
    page: "index.html#knowledge-brain",
    endpoint: "/api/saas/knowledge-search",
    minTier: "enterprise-texas",
    summary: "Private semantic search across isolated tenant-* audits, SOPs, and multi-branch deliverables.",
  },
  {
    id: "service-fulfillment",
    name: "Active Services Fulfillment Runner",
    page: "index.html#active-services-hub",
    endpoint: "/api/saas/service-execute",
    minTier: "starter-audit",
    summary: "Subscription-gated execution across all 6 TSBR services grounded in agency playbooks.",
  },
];

export const SUBSCRIPTION_PLANS = [
  {
    id: "starter-audit",
    tierRank: 1,
    badge: "Starter Audit",
    name: "15-Point Audit",
    priceLabel: "$0",
    priceMonthly: 0,
    priceYearly: 0,
    billingCycle: "one-time",
    priceUnit: "/ one-time",
    ctaLabel: "Request Free Audit",
    featured: false,
    maxLocations: 1,
    summary:
      "Benchmark your GBP, 7x7 Map Pack grid, NAP citations, and AI Overview gaps.",
    saasCapabilities: [
      "15-Point Socratic Audit Wizard",
      "Active Services Fulfillment (Starter)",
    ],
    features: [
      {
        id: "written-15-point-audit",
        label: "Written 15-point Texas SEO audit",
        serviceId: "texas-local-seo",
        minTier: "starter-audit",
        appRoute: "audit.html",
        moduleId: "audit-wizard",
      },
      {
        id: "top-3-competitor-breakdown",
        label: "Top-3 local competitor breakdown",
        serviceId: "texas-local-seo",
        minTier: "starter-audit",
        appRoute: "audit.html",
        moduleId: "audit-wizard",
      },
      {
        id: "ai-overview-snapshot",
        label: "AI Overview citation snapshot",
        serviceId: "ai-search-overviews",
        minTier: "starter-audit",
        appRoute: "audit.html",
        moduleId: "audit-wizard",
      },
      {
        id: "founder-audit-review",
        label: "Direct review by Mike Kaswatuka",
        serviceId: "all-services-overview",
        minTier: "starter-audit",
        appRoute: "index.html",
        moduleId: "service-fulfillment",
      },
    ],
  },
  {
    id: "local-velocity",
    tierRank: 2,
    badge: "Single Metro",
    name: "Local Velocity",
    priceLabel: "$795",
    priceMonthly: 795,
    priceYearly: 635,
    billingCycle: "monthly",
    priceUnit: "/ month",
    ctaLabel: "Get Started »",
    featured: false,
    maxLocations: 1,
    summary:
      "For single-location Texas B2B firms climbing into the Top-3 Google Map Pack.",
    saasCapabilities: [
      "15-Point Audit Wizard",
      "90-Day GBP Velocity Planner",
      "3 Parallel SEO Execution Workers",
      "4-Phase Drop Debugger & Live URL Verifier",
    ],
    features: [
      {
        id: "gmb-velocity-setup",
        label: "Full GMB Velocity System setup",
        serviceId: "google-business-profile",
        minTier: "local-velocity",
        appRoute: "planner.html",
        moduleId: "velocity-planner",
      },
      {
        id: "weekly-gbp-posts",
        label: "Weekly geo-relevant GBP posts",
        serviceId: "google-business-profile",
        minTier: "local-velocity",
        appRoute: "planner.html",
        moduleId: "parallel-workers",
      },
      {
        id: "nap-citations-70",
        label: "70+ Tier-1 & B2B NAP citations",
        serviceId: "texas-local-seo",
        minTier: "local-velocity",
        appRoute: "planner.html",
        moduleId: "velocity-planner",
      },
      {
        id: "b2b-review-workflow",
        label: "B2B verified review workflow",
        serviceId: "b2b-lead-generation",
        minTier: "local-velocity",
        appRoute: "planner.html",
        moduleId: "parallel-workers",
      },
      {
        id: "monthly-mappack-grid",
        label: "Monthly Map Pack grid & live URL verifier",
        serviceId: "google-business-profile",
        minTier: "local-velocity",
        appRoute: "debugger.html",
        moduleId: "url-verifier",
      },
    ],
  },
  {
    id: "multi-metro-growth",
    tierRank: 3,
    badge: "Most Popular",
    name: "Multi-Metro Growth",
    priceLabel: "$1,495",
    priceMonthly: 1495,
    priceYearly: 1195,
    billingCycle: "monthly",
    priceUnit: "/ month",
    ctaLabel: "Book Strategy Call",
    featured: true,
    maxLocations: 5,
    summary:
      "For commercial leaders dominating Google Maps & AI Overviews across Texas corridors.",
    saasCapabilities: [
      "All Local Velocity SaaS Tools +",
      "4 Multi-Agent SEO Squads (10 Agents)",
      "E-E-A-T & AI Overview Snippet Grader",
      "TSBR Growth OS Client Portal Access",
    ],
    features: [
      {
        id: "ai-geo-schema-engine",
        label: "AI Overview & GEO schema engine",
        serviceId: "ai-search-overviews",
        minTier: "multi-metro-growth",
        appRoute: "teams.html",
        moduleId: "eeat-grader",
      },
      {
        id: "multi-corridor-silos",
        label: "Multi-corridor location silos",
        serviceId: "texas-local-seo",
        minTier: "multi-metro-growth",
        appRoute: "teams.html",
        moduleId: "agent-squads",
      },
      {
        id: "mappack-spam-defense",
        label: "Competitor Map Pack spam defense",
        serviceId: "google-business-profile",
        minTier: "multi-metro-growth",
        appRoute: "debugger.html",
        moduleId: "drop-debugger",
      },
      {
        id: "growth-os-client-access",
        label: "TSBR Growth OS client access (4 Squads · 10 Agents)",
        serviceId: "tsbr-growth-os-saas",
        minTier: "multi-metro-growth",
        appRoute: "index.html",
        moduleId: "agent-squads",
      },
      {
        id: "founder-direct-line",
        label: "Direct line to Mike Kaswatuka",
        serviceId: "b2b-lead-generation",
        minTier: "multi-metro-growth",
        appRoute: "teams.html",
        moduleId: "agent-squads",
      },
    ],
  },
  {
    id: "enterprise-texas",
    tierRank: 4,
    badge: "Statewide",
    name: "Enterprise Texas",
    priceLabel: "Custom",
    priceMonthly: 2950,
    priceYearly: 2360,
    billingCycle: "custom",
    priceUnit: "/ multi-branch",
    ctaLabel: "Contact Sales »",
    featured: false,
    maxLocations: 50,
    summary:
      "For regional industrial & commercial operators spanning 3–50+ Texas locations.",
    saasCapabilities: [
      "All 10 TSBR Growth OS Engines Unlocked",
      "Dedicated Tenant Vector Brain Search",
      "Semantic Cannibalization Matrix",
      "Executive SLA & Custom Branch Billing",
    ],
    features: [
      {
        id: "unlimited-texas-branches",
        label: "Unlimited Texas branch locations",
        serviceId: "texas-local-seo",
        minTier: "enterprise-texas",
        appRoute: "teams.html",
        moduleId: "agent-squads",
      },
      {
        id: "dedicated-tenant-brain",
        label: "Dedicated tenant Vector Brain",
        serviceId: "tsbr-growth-os-saas",
        minTier: "enterprise-texas",
        appRoute: "index.html",
        moduleId: "vector-brain-search",
      },
      {
        id: "custom-cannibalization-audits",
        label: "Custom semantic cannibalization audits",
        serviceId: "texas-local-seo",
        minTier: "enterprise-texas",
        appRoute: "teams.html",
        moduleId: "cannibalization-matrix",
      },
      {
        id: "executive-sla-roadmap",
        label: "Executive SLA & quarterly roadmap",
        serviceId: "all-services-overview",
        minTier: "enterprise-texas",
        appRoute: "planner.html",
        moduleId: "velocity-planner",
      },
    ],
  },
];

export const ACTIVE_SERVICES = [
  {
    id: "all-services-overview",
    name: "All Services Overview",
    shortLabel: "Services Hub",
    publicPage: "../services.html",
    appRoute: "index.html",
    minTier: "starter-audit",
    category: "Agency Program",
    description:
      "Master Texas B2B local search roadmap, founder review by Mike Kaswatuka, and executive SLA quarterly governance across all active pillars.",
    deliverableIds: ["founder-audit-review", "executive-sla-roadmap"],
  },
  {
    id: "google-business-profile",
    name: "Google Business Profile",
    shortLabel: "GBP Velocity",
    publicPage: "../gmb-optimization.html",
    appRoute: "planner.html",
    minTier: "local-velocity",
    category: "Map Pack Engine",
    description:
      "Full GMB Velocity System setup, weekly geo-relevant GBP posts, monthly 7x7 Map Pack grid + live URL verifier, and competitor spam defense.",
    deliverableIds: [
      "gmb-velocity-setup",
      "weekly-gbp-posts",
      "monthly-mappack-grid",
      "mappack-spam-defense",
    ],
  },
  {
    id: "ai-search-overviews",
    name: "AI Search & Overviews",
    shortLabel: "AI & GEO",
    publicPage: "../ai-search-optimization.html",
    appRoute: "teams.html",
    minTier: "starter-audit",
    fullTier: "multi-metro-growth",
    category: "Generative Engine",
    description:
      "AI Overview citation snapshot benchmarks, unified JSON-LD & GEO schema engine, and 5-dimension E-E-A-T snippet grader.",
    deliverableIds: ["ai-overview-snapshot", "ai-geo-schema-engine"],
  },
  {
    id: "texas-local-seo",
    name: "Texas Local SEO",
    shortLabel: "Texas SEO",
    publicPage: "../local-seo-texas.html",
    appRoute: "audit.html",
    minTier: "starter-audit",
    category: "Corridor Authority",
    description:
      "Written 15-point Texas SEO audit, Top-3 competitor breakdown, 70+ NAP citations, multi-corridor silos, unlimited branches, and semantic cannibalization audits.",
    deliverableIds: [
      "written-15-point-audit",
      "top-3-competitor-breakdown",
      "nap-citations-70",
      "multi-corridor-silos",
      "unlimited-texas-branches",
      "custom-cannibalization-audits",
    ],
  },
  {
    id: "b2b-lead-generation",
    name: "B2B Lead Generation",
    shortLabel: "B2B Leads",
    publicPage: "../b2b-lead-generation.html",
    appRoute: "teams.html",
    minTier: "local-velocity",
    category: "Commercial Pipeline",
    description:
      "B2B verified 5-star review workflow, commercial RFQ conversion architecture, multi-agent lead amplification, and direct advisory line to Mike Kaswatuka.",
    deliverableIds: ["b2b-review-workflow", "founder-direct-line"],
  },
  {
    id: "tsbr-growth-os-saas",
    name: "TSBR Growth OS (SaaS)",
    shortLabel: "Growth OS",
    publicPage: "index.html",
    appRoute: "index.html",
    minTier: "multi-metro-growth",
    category: "Autonomous Platform",
    description:
      "Direct TSBR Growth OS client portal access (10 specialized agents, 90-day sprints, live verifier) and Enterprise dedicated tenant Vector Brain isolation.",
    deliverableIds: ["growth-os-client-access", "dedicated-tenant-brain"],
  },
];

export const ALL_FEATURES = SUBSCRIPTION_PLANS.flatMap((plan) =>
  plan.features.map((f) => ({
    ...f,
    planId: plan.id,
    planName: plan.name,
    planBadge: plan.badge,
  }))
);

export function getPlanById(planId) {
  return SUBSCRIPTION_PLANS.find((p) => p.id === planId) || SUBSCRIPTION_PLANS[0];
}

export function getServiceById(serviceId) {
  return ACTIVE_SERVICES.find((s) => s.id === serviceId) || null;
}

export function getFeatureById(featureId) {
  return ALL_FEATURES.find((f) => f.id === featureId) || null;
}

export function getTierRank(planId) {
  const idx = TIER_ORDER.indexOf(planId);
  return idx === -1 ? 0 : idx + 1;
}

export function canTierAccess(currentTierId, requiredTierId) {
  if (!requiredTierId) return true;
  return getTierRank(currentTierId) >= getTierRank(requiredTierId);
}

export function canClientAccessFeature(planId, feature, overrides = {}) {
  const grants = Array.isArray(overrides.customGrants) ? overrides.customGrants : [];
  const revokes = Array.isArray(overrides.customRevokes) ? overrides.customRevokes : [];
  if (feature && revokes.includes(feature.id)) return false;
  if (feature && grants.includes(feature.id)) return true;
  return canTierAccess(planId, feature ? feature.minTier : "starter-audit");
}

export function computeSubscriptionPrice(planId, billingInterval = "monthly", customMonthlyRate = null, branches = 1) {
  const plan = getPlanById(planId);
  if (plan.id === "starter-audit") {
    return { amountCents: 0, amountDollars: 0, cycleLabel: "one-time", display: "$0 / one-time" };
  }
  if (plan.id === "enterprise-texas") {
    const base = Number(customMonthlyRate) > 0
      ? Number(customMonthlyRate)
      : Math.max(2950, 2200 + Math.max(1, Number(branches || 3)) * 175);
    const rate = billingInterval === "yearly" ? Math.round(base * 0.8) : base;
    return {
      amountCents: Math.round(rate * 100),
      amountDollars: rate,
      cycleLabel: billingInterval === "yearly" ? "yearly" : "monthly",
      display: `$${rate.toLocaleString()} / mo (${billingInterval === "yearly" ? "Annual -20%" : "Enterprise SLA"})`,
    };
  }
  const rate =
    Number(customMonthlyRate) > 0
      ? Number(customMonthlyRate)
      : billingInterval === "yearly"
      ? plan.priceYearly
      : plan.priceMonthly;
  return {
    amountCents: Math.round(rate * 100),
    amountDollars: rate,
    cycleLabel: billingInterval === "yearly" ? "yearly" : "monthly",
    display:
      billingInterval === "yearly"
        ? `$${rate.toLocaleString()} / mo (Annual -20%)`
        : `$${rate.toLocaleString()} / month`,
  };
}

export function getEntitlementSummary(planId, overrides = {}) {
  const plan = getPlanById(planId);
  const unlockedFeatures = ALL_FEATURES.filter((f) =>
    canClientAccessFeature(plan.id, f, overrides)
  );
  const lockedFeatures = ALL_FEATURES.filter(
    (f) => !canClientAccessFeature(plan.id, f, overrides)
  );
  const services = ACTIVE_SERVICES.map((svc) => {
    const svcFeatures = ALL_FEATURES.filter((f) => f.serviceId === svc.id);
    const activeFeatures = svcFeatures.filter((f) =>
      canClientAccessFeature(plan.id, f, overrides)
    );
    const unlocked = activeFeatures.length > 0;
    return {
      ...svc,
      unlocked,
      activeFeatureCount: activeFeatures.length,
      totalFeatureCount: svcFeatures.length,
      features: svcFeatures.map((f) => ({
        ...f,
        unlocked: canClientAccessFeature(plan.id, f, overrides),
      })),
    };
  });

  const modules = SAAS_MODULES.map((m) => ({
    ...m,
    unlocked: canTierAccess(plan.id, m.minTier),
  }));

  return {
    plan,
    unlockedCount: unlockedFeatures.length,
    totalFeatureCount: ALL_FEATURES.length,
    unlockedServiceCount: services.filter((s) => s.unlocked).length,
    totalServiceCount: services.length,
    unlockedModuleCount: modules.filter((m) => m.unlocked).length,
    totalModuleCount: modules.length,
    unlockedFeatureIds: unlockedFeatures.map((f) => f.id),
    lockedFeatureIds: lockedFeatures.map((f) => f.id),
    modules,
    services,
  };
}
