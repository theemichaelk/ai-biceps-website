/**
 * TSBR Growth OS Real Client Billing, Invoicing & Stripe Checkout API.
 * GET  /api/saas/billing — returns live invoices ledger, revenue KPIs, and Stripe readiness.
 * POST /api/saas/billing — creates itemized client invoices, launches live Stripe Checkout
 *      Sessions (when STRIPE_SECRET_KEY is configured), marks invoices paid/overdue/refunded/void,
 *      and automatically synchronizes the client's subscription billingStatus.
 */

import {
  requireSaasAuth,
  queryPineconeNamespace,
  upsertPineconeTenantRecord,
  json,
  cors,
} from "./_auth.js";
import {
  hasD1,
  dbListInvoices,
  dbUpsertInvoice,
  dbUpdateSubscriptionBillingStatus,
  recordAuditLog,
} from "./_db.js";
import { getPlanById, computeSubscriptionPrice } from "./_catalog.js";

export const SEED_INVOICES = [
  {
    id: "INV-TSBR-260101",
    subscriptionId: "sub-lonestar-hvac",
    businessName: "Lone Star Industrial HVAC",
    contactName: "Marcus Alvarez",
    email: "ops@lonestarindustrialhvac.example",
    metro: "Houston",
    planId: "multi-metro-growth",
    planName: "Multi-Metro Growth",
    billingInterval: "monthly",
    amountDollars: 1495,
    amountCents: 149500,
    currency: "USD",
    status: "paid",
    dueDate: "2026-12-01",
    paidAt: "2026-11-28T16:10:00.000Z",
    paymentMethod: "ACH Bank Transfer",
    stripeCheckoutUrl: "",
    lineItems: [
      {
        description: "Multi-Metro Growth (Most Popular) — Houston Corridor (4 branches)",
        quantity: 1,
        unitPrice: 1495,
        total: 1495,
      },
    ],
    notes: "Monthly Multi-Metro Growth retainer + TSBR Growth OS client access.",
    createdAt: "2026-11-20T14:00:00.000Z",
  },
  {
    id: "INV-TSBR-260102",
    subscriptionId: "sub-metroplex-fab",
    businessName: "Metroplex Fabrication Co",
    contactName: "Rachel Boone",
    email: "growth@metroplexfab.example",
    metro: "Arlington / DFW",
    planId: "local-velocity",
    planName: "Local Velocity",
    billingInterval: "yearly",
    amountDollars: 635,
    amountCents: 63500,
    currency: "USD",
    status: "paid",
    dueDate: "2026-12-05",
    paidAt: "2026-12-03T11:25:00.000Z",
    paymentMethod: "Corporate Card",
    stripeCheckoutUrl: "",
    lineItems: [
      {
        description: "Local Velocity (Single Metro) — Arlington / DFW (Annual -20% rate)",
        quantity: 1,
        unitPrice: 635,
        total: 635,
      },
    ],
    notes: "Single-location GBP Velocity & monthly Map Pack geogrid retainer.",
    createdAt: "2026-11-25T16:30:00.000Z",
  },
  {
    id: "INV-TSBR-260103",
    subscriptionId: "sub-brazos-logistics",
    businessName: "Brazos Statewide Freight & Logistics",
    contactName: "David Whitaker",
    email: "exec@brazosfreight.example",
    metro: "Statewide",
    planId: "enterprise-texas",
    planName: "Enterprise Texas",
    billingInterval: "custom",
    amountDollars: 4650,
    amountCents: 465000,
    currency: "USD",
    status: "open",
    dueDate: "2026-12-18",
    paidAt: null,
    paymentMethod: "",
    stripeCheckoutUrl: "",
    lineItems: [
      {
        description: "Enterprise Texas Statewide SLA (14 branches + Dedicated Tenant Vector Brain)",
        quantity: 1,
        unitPrice: 4650,
        total: 4650,
      },
    ],
    notes: "Q4 Statewide Texas Enterprise retainer & custom cannibalization audits.",
    createdAt: "2026-12-04T10:15:00.000Z",
  },
];

export async function createStripeCheckoutSession(env, opts) {
  if (!env || !env.STRIPE_SECRET_KEY || !opts.amountCents || opts.amountCents <= 0) {
    return "";
  }
  try {
    const params = new URLSearchParams();
    params.set("mode", opts.recurring ? "subscription" : "payment");
    params.set("success_url", opts.successUrl);
    params.set("cancel_url", opts.cancelUrl);
    if (opts.email) params.set("customer_email", opts.email);
    params.set("client_reference_id", opts.invoiceId);
    params.set("line_items[0][quantity]", "1");
    params.set("line_items[0][price_data][currency]", "usd");
    params.set("line_items[0][price_data][unit_amount]", String(opts.amountCents));
    params.set(
      "line_items[0][price_data][product_data][name]",
      `TSBR Enterprises — ${opts.planName}`
    );
    params.set(
      "line_items[0][price_data][product_data][description]",
      `Invoice ${opts.invoiceId} for ${opts.businessName}`
    );
    if (opts.recurring) {
      params.set(
        "line_items[0][price_data][recurring][interval]",
        opts.interval === "year" ? "year" : "month"
      );
    }

    const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });
    if (!res.ok) return "";
    const data = await res.json();
    return String((data && data.url) || "");
  } catch {
    return "";
  }
}

export async function fetchAllInvoices(env) {
  const map = new Map();
  for (const inv of SEED_INVOICES) {
    map.set(inv.id, { ...inv, source: "seed-ledger" });
  }

  const d1Rows = await dbListInvoices(env);
  if (Array.isArray(d1Rows)) {
    for (const row of d1Rows) {
      if (row && row.id) {
        const seed = map.get(row.id) || {};
        map.set(row.id, {
          ...seed,
          ...row,
          contactName: row.contactName || seed.contactName || "Client Billing",
          source: "tsbr-d1",
        });
      }
    }
  } else {
    const hits = await queryPineconeNamespace(
      env,
      "agency-billing",
      "TSBR invoice subscription client amount status",
      40
    );
    for (const h of hits) {
      const raw = h.text || "";
      const idx = raw.indexOf("JSON::");
      if (idx === -1) continue;
      try {
        const parsed = JSON.parse(raw.slice(idx + 6));
        if (parsed && parsed.id) {
          map.set(parsed.id, { ...parsed, source: "tsbr-vector" });
        }
      } catch {
        // Ignore malformed chunk
      }
    }
  }

  return Array.from(map.values()).sort((a, b) =>
    String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
  );
}

export async function persistInvoice(env, invoice) {
  const d1Ok = await dbUpsertInvoice(env, invoice);
  const vecOk = await upsertPineconeTenantRecord(env, "agency-billing", {
    _id: `invoice-${invoice.id}`,
    title: `${invoice.id} — ${invoice.businessName} ($${invoice.amountDollars})`,
    url: `/app/billing.html?inv=${encodeURIComponent(invoice.id)}`,
    category: "client-invoice",
    plan_id: invoice.planId || "",
    status: invoice.status || "open",
    text: `TSBR invoice ${invoice.id} subscription ${invoice.subscriptionId || ""} client ${invoice.businessName} plan ${invoice.planName} amount ${invoice.amountDollars} status ${invoice.status} JSON::${JSON.stringify(invoice)}`,
  });
  return d1Ok || vecOk;
}

export async function syncSubscriptionBillingStatus(env, subscriptionId, billingStatus, statusOverride = null) {
  if (!subscriptionId) return false;
  const d1Ok = await dbUpdateSubscriptionBillingStatus(env, subscriptionId, billingStatus, statusOverride);
  let vecOk = false;
  const hits = await queryPineconeNamespace(env, "agency-subscriptions", subscriptionId, 10);
  for (const h of hits) {
    const raw = h.text || "";
    const idx = raw.indexOf("JSON::");
    if (idx === -1) continue;
    try {
      const sub = JSON.parse(raw.slice(idx + 6));
      if (sub && sub.id === subscriptionId) {
        sub.billingStatus = billingStatus;
        if (statusOverride) sub.status = statusOverride;
        sub.updatedAt = new Date().toISOString();
        vecOk = await upsertPineconeTenantRecord(env, "agency-subscriptions", {
          _id: `subscription-${sub.id}`,
          title: `${sub.businessName} — ${getPlanById(sub.planId).name} (${sub.metro})`,
          url: `/app/admin.html?client=${encodeURIComponent(sub.id)}`,
          category: "client-subscription",
          metro: sub.metro,
          plan_id: sub.planId,
          portal_token: sub.portalToken,
          text: `TSBR client subscription ${sub.businessName} plan ${getPlanById(sub.planId).name} ${sub.planId} metro ${sub.metro} token ${sub.portalToken} status ${sub.status} billing ${sub.billingStatus} JSON::${JSON.stringify(sub)}`,
        });
        break;
      }
    } catch {
      // continue
    }
  }
  return d1Ok || vecOk;
}

export async function onRequestOptions(context = {}) {
  return cors(new Response(null, { status: 204 }), context.request);
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const auth = await requireSaasAuth(request, env);
  if (!auth.ok) return auth.response;

  const invoices = await fetchAllInvoices(env);
  const totalCollected = invoices
    .filter((i) => i.status === "paid")
    .reduce((s, i) => s + Number(i.amountDollars || 0), 0);
  const totalOpen = invoices
    .filter((i) => i.status === "open" || i.status === "overdue")
    .reduce((s, i) => s + Number(i.amountDollars || 0), 0);

  return cors(
    json({
      ok: true,
      stripeConfigured: Boolean(env && env.STRIPE_SECRET_KEY),
      summary: {
        totalInvoices: invoices.length,
        paidCount: invoices.filter((i) => i.status === "paid").length,
        openCount: invoices.filter((i) => i.status === "open" || i.status === "overdue").length,
        totalCollectedDollars: totalCollected,
        totalOpenDollars: totalOpen,
      },
      invoices,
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

  const action = String(body.action || "create-invoice").trim().toLowerCase();
  const reqOrigin = new URL(request.url).origin;

  if (action === "create-invoice") {
    const businessName = String(body.businessName || "").trim();
    if (!businessName) {
      return cors(json({ ok: false, error: "Client businessName is required." }, 400));
    }
    const plan = getPlanById(String(body.planId || "multi-metro-growth").trim());
    const billingInterval = String(body.billingInterval || "monthly").trim();
    const branches = Math.max(1, Number(body.branches || 1));
    const customAmount = Number(body.customAmount || 0);
    const setupFee = Math.max(0, Number(body.setupFee || 0));
    const discount = Math.max(0, Number(body.discount || 0));
    const computed = computeSubscriptionPrice(
      plan.id,
      billingInterval,
      customAmount > 0 ? customAmount : null,
      branches
    );

    const lineItems = [
      {
        description:
          String(body.lineDescription || "").trim() ||
          `${plan.name} (${plan.badge}) — ${String(body.metro || "Texas")} (${branches} branch${branches > 1 ? "es" : ""})`,
        quantity: 1,
        unitPrice: computed.amountDollars,
        total: computed.amountDollars,
      },
    ];
    if (setupFee > 0) {
      lineItems.push({
        description: "Onboarding & Forensic 7x7 Map Pack Setup",
        quantity: 1,
        unitPrice: setupFee,
        total: setupFee,
      });
    }
    if (discount > 0) {
      lineItems.push({
        description: "Agency Partner Discount",
        quantity: 1,
        unitPrice: -discount,
        total: -discount,
      });
    }

    const totalDollars = Math.max(
      0,
      lineItems.reduce((sum, li) => sum + Number(li.total || 0), 0)
    );
    const totalCents = Math.round(totalDollars * 100);
    const invoiceId = String(body.id || `INV-TSBR-${String(Date.now()).slice(-6)}`).trim();
    const nowIso = new Date().toISOString();
    const dueDate =
      String(body.dueDate || "").trim() ||
      new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

    let stripeCheckoutUrl = String(body.customPaymentUrl || "").trim();
    if (!stripeCheckoutUrl && env && env.STRIPE_SECRET_KEY && totalCents > 0) {
      stripeCheckoutUrl = await createStripeCheckoutSession(env, {
        invoiceId,
        businessName,
        email: String(body.email || "").trim(),
        planName: `${plan.name} (${billingInterval})`,
        amountCents: totalCents,
        recurring: Boolean(body.recurring && (billingInterval === "monthly" || billingInterval === "yearly")),
        interval: billingInterval === "yearly" ? "year" : "month",
        successUrl: `${reqOrigin}/app/billing.html?inv=${encodeURIComponent(invoiceId)}&paid=1`,
        cancelUrl: `${reqOrigin}/app/billing.html?inv=${encodeURIComponent(invoiceId)}`,
      });
    }

    const invoice = {
      id: invoiceId,
      subscriptionId: String(body.subscriptionId || "").trim(),
      businessName,
      contactName: String(body.contactName || "Client Billing").trim(),
      email: String(body.email || "").trim().toLowerCase(),
      metro: String(body.metro || "Texas").trim(),
      planId: plan.id,
      planName: plan.name,
      billingInterval,
      amountDollars: totalDollars,
      amountCents: totalCents,
      currency: "USD",
      status: totalDollars === 0 ? "paid" : "open",
      dueDate,
      paidAt: totalDollars === 0 ? nowIso : null,
      paymentMethod: totalDollars === 0 ? "Complimentary ($0)" : "",
      stripeCheckoutUrl,
      lineItems,
      notes: String(body.notes || `TSBR Enterprises subscription billing — ${plan.name}`).trim(),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const persisted = await persistInvoice(env, invoice);
    await recordAuditLog(env, {
      eventType: "invoice.created",
      actorRole: "agency-admin",
      actorId: "admin",
      targetType: "invoice",
      targetId: invoiceId,
      status: "ok",
      httpStatus: 200,
      summary: `Created invoice ${invoiceId} for ${businessName} ($${totalDollars})`,
      meta: { planId: plan.id, amountDollars: totalDollars, stripeSessionCreated: Boolean(stripeCheckoutUrl) },
    });
    return cors(
      json({
        ok: true,
        action,
        storageEngine: hasD1(env) ? "tsbr-d1" : "tsbr-vector",
        persistedToBrain: persisted,
        stripeSessionCreated: Boolean(stripeCheckoutUrl),
        invoice,
        hostedInvoiceUrl: `billing.html?inv=${encodeURIComponent(invoiceId)}`,
      }),
      request
    );
  }

  // Status transitions: mark-paid | mark-overdue | refund | void
  const invoiceId = String(body.invoiceId || body.id || "").trim();
  if (!invoiceId) {
    return cors(json({ ok: false, error: "invoiceId is required." }, 400));
  }

  const all = await fetchAllInvoices(env);
  const existing = all.find((i) => i.id === invoiceId);
  if (!existing) {
    return cors(json({ ok: false, error: `Invoice ${invoiceId} not found.` }, 404));
  }

  const nowIso = new Date().toISOString();
  const updated = { ...existing, updatedAt: nowIso };
  let subBillingStatus = null;
  let subStatusOverride = null;

  if (action === "mark-paid") {
    updated.status = "paid";
    updated.paidAt = nowIso;
    updated.paymentMethod = String(body.paymentMethod || "Admin Recorded Payment").trim();
    subBillingStatus = "paid";
    subStatusOverride = "active";
  } else if (action === "mark-overdue") {
    updated.status = "overdue";
    subBillingStatus = "past_due";
  } else if (action === "refund") {
    updated.status = "refunded";
    updated.refundedAt = nowIso;
    subBillingStatus = "refunded";
  } else if (action === "void") {
    updated.status = "void";
  } else {
    return cors(json({ ok: false, error: `Unsupported billing action: ${action}` }, 400));
  }

  const persisted = await persistInvoice(env, updated);
  let subscriptionSynced = false;
  if (subBillingStatus && updated.subscriptionId) {
    subscriptionSynced = await syncSubscriptionBillingStatus(
      env,
      updated.subscriptionId,
      subBillingStatus,
      subStatusOverride
    );
  }

  await recordAuditLog(env, {
    eventType: `invoice.${action}`,
    actorRole: "agency-admin",
    actorId: "admin",
    targetType: "invoice",
    targetId: invoiceId,
    status: "ok",
    httpStatus: 200,
    summary: `Invoice ${invoiceId} (${updated.businessName}) -> ${updated.status}`,
    meta: { amountDollars: updated.amountDollars, subscriptionId: updated.subscriptionId, subscriptionSynced },
  });

  return cors(
    json({
      ok: true,
      action,
      storageEngine: hasD1(env) ? "tsbr-d1" : "tsbr-vector",
      persistedToBrain: persisted,
      subscriptionSynced,
      invoice: updated,
    }),
    request
  );
}
