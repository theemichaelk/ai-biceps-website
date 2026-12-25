/**
 * TSBR Enterprises Live Self-Serve Client Sign-Up Subscription API.
 * POST /api/signup-subscription — converts a website pricing/contact signup into:
 *  1) A live Client Subscription persisted to TSBR Vector Brain (agency-subscriptions)
 *  2) An isolated client tenant-* Vector Brain namespace & Client Portal Token (TSBR-CL-*)
 *  3) A live Billing Invoice (INV-TSBR-*) persisted to agency-billing (+ live Stripe Checkout if configured)
 *  4) Instant Admin notification via FormSubmit so Mike Kaswatuka sees it immediately.
 */

import {
  toTenantNamespace,
  upsertPineconeTenantRecord,
  json,
  cors,
} from "./saas/_auth.js";
import {
  hasD1,
  dbUpsertSubscription,
  dbUpsertInvoice,
  recordAuditLog,
} from "./saas/_db.js";
import {
  getPlanById,
  computeSubscriptionPrice,
  getEntitlementSummary,
} from "./saas/_catalog.js";
import { createStripeCheckoutSession } from "./saas/billing.js";

const FORM_ENDPOINT = "https://formsubmit.co/ajax/hello@tsbrenterprises.com";

export async function onRequestOptions() {
  return cors(new Response(null, { status: 204 }));
}

export async function onRequestPost(context) {
  const { request, env } = context;

  let body;
  try {
    body = await request.json();
  } catch {
    return cors(json({ ok: false, error: "Invalid JSON payload" }, 400));
  }

  const businessName = String(body.businessName || body.business || "").trim();
  const contactName = String(body.contactName || body.name || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const phone = String(body.phone || "").trim();
  const website = String(body.website || "").trim();
  const metro = String(body.metro || body.city || "Arlington / DFW").trim();
  const vertical = String(body.vertical || body.industry || "Commercial Contracting").trim();
  const branches = Math.max(1, Number(body.branches || 1));
  const plan = getPlanById(String(body.planId || body.subscription_tier || "starter-audit").trim());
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

  if (!businessName || !email || !email.includes("@")) {
    return cors(
      json({ ok: false, error: "Business name and a valid work email are required." }, 400)
    );
  }

  const nowIso = new Date().toISOString();
  const slug = toTenantNamespace(businessName).replace(/^tenant-/, "");
  const subId = `sub-${slug}-${String(Date.now()).slice(-4)}`;
  const prefix = businessName.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 4).padEnd(4, "X");
  const portalToken = `TSBR-CL-${prefix}${String(Date.now()).slice(-4)}`;
  const tenantNamespace = toTenantNamespace(businessName);

  const pricing = computeSubscriptionPrice(plan.id, billingInterval, null, branches);
  const isFree = plan.id === "starter-audit";
  const isEnterprise = plan.id === "enterprise-texas";

  const subscription = {
    id: subId,
    businessName,
    contactName: contactName || "Client Owner",
    email,
    phone,
    website,
    metro,
    vertical,
    branches,
    planId: plan.id,
    billingInterval,
    customMonthlyRate: isEnterprise ? pricing.amountDollars : null,
    status: isFree ? "active" : isEnterprise ? "active" : "active",
    billingStatus: isFree ? "paid" : isEnterprise ? "quote-sent" : "pending-payment",
    tenantNamespace,
    portalToken,
    customGrants: [],
    customRevokes: [],
    adminNotes: String(body.message || "Self-serve website subscription signup").slice(0, 400),
    origin: "website-signup",
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const invoiceId = `INV-TSBR-${String(Date.now()).slice(-6)}`;
  const dueDate = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const lineItems = [
    {
      description: `${plan.name} (${plan.badge}) — ${metro} (${branches} branch${branches > 1 ? "es" : ""})`,
      quantity: 1,
      unitPrice: pricing.amountDollars,
      total: pricing.amountDollars,
    },
  ];

  const reqOrigin = new URL(request.url).origin;
  let stripeCheckoutUrl = "";
  if (env && env.STRIPE_SECRET_KEY && pricing.amountCents > 0) {
    stripeCheckoutUrl = await createStripeCheckoutSession(env, {
      invoiceId,
      businessName,
      email,
      planName: `${plan.name} (${billingInterval})`,
      amountCents: pricing.amountCents,
      recurring: billingInterval === "monthly" || billingInterval === "yearly",
      interval: billingInterval === "yearly" ? "year" : "month",
      successUrl: `${reqOrigin}/app/billing.html?inv=${encodeURIComponent(invoiceId)}&paid=1`,
      cancelUrl: `${reqOrigin}/app/billing.html?inv=${encodeURIComponent(invoiceId)}`,
    });
  }

  const invoice = {
    id: invoiceId,
    subscriptionId: subId,
    businessName,
    contactName: subscription.contactName,
    email,
    metro,
    planId: plan.id,
    planName: plan.name,
    billingInterval,
    amountDollars: pricing.amountDollars,
    amountCents: pricing.amountCents,
    currency: "USD",
    status: isFree ? "paid" : "open",
    dueDate,
    paidAt: isFree ? nowIso : null,
    paymentMethod: isFree ? "Complimentary Starter Audit" : "",
    stripeCheckoutUrl: stripeCheckoutUrl || "",
    lineItems,
    notes: isFree
      ? "Complimentary 15-Point Texas Local SEO Audit activated."
      : `Subscription invoice for ${plan.name} (${pricing.display}).`,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const subD1 = await dbUpsertSubscription(env, subscription);
  const invD1 = await dbUpsertInvoice(env, invoice);

  const subPersisted = await upsertPineconeTenantRecord(env, "agency-subscriptions", {
    _id: `subscription-${subId}`,
    title: `${businessName} — ${plan.name} (${metro})`,
    url: `/app/admin.html?client=${encodeURIComponent(subId)}`,
    category: "client-subscription",
    metro,
    plan_id: plan.id,
    portal_token: portalToken,
    text: `TSBR client subscription ${businessName} plan ${plan.name} ${plan.id} metro ${metro} token ${portalToken} status ${subscription.status} billing ${subscription.billingStatus} JSON::${JSON.stringify(subscription)}`,
  });

  const invPersisted = await upsertPineconeTenantRecord(env, "agency-billing", {
    _id: `invoice-${invoiceId}`,
    title: `${invoiceId} — ${businessName} ($${pricing.amountDollars})`,
    url: `/app/billing.html?inv=${encodeURIComponent(invoiceId)}`,
    category: "client-invoice",
    plan_id: plan.id,
    status: invoice.status,
    text: `TSBR invoice ${invoiceId} subscription ${subId} client ${businessName} plan ${plan.name} amount ${pricing.amountDollars} status ${invoice.status} JSON::${JSON.stringify(invoice)}`,
  });

  await recordAuditLog(env, {
    eventType: "subscription.signup",
    actorRole: "client-subscriber",
    actorId: email,
    targetType: "subscription",
    targetId: subId,
    status: "ok",
    httpStatus: 200,
    summary: `Self-serve signup: ${businessName} (${plan.name}, $${pricing.amountDollars})`,
    meta: { invoiceId, metro, branches, subD1, invD1 },
  });

  // Initialize tenant-* memory snapshot
  await upsertPineconeTenantRecord(env, tenantNamespace, {
    _id: `tenant-signup-${subId}`,
    title: `${businessName} — Live Subscription Activated (${plan.name})`,
    url: `/app/index.html?client=${encodeURIComponent(subId)}&plan=${encodeURIComponent(plan.id)}`,
    category: "tenant-bootstrap",
    metro,
    text: `Client ${businessName} (${metro}, ${vertical}) signed up for ${plan.name} (${pricing.display}). Portal Token: ${portalToken}. Invoice: ${invoiceId}.`,
  });

  // Notify Mike Kaswatuka asynchronously (best-effort; never fail signup if mail relay is unavailable in tests)
  if (!env || env.TSBR_SKIP_EMAIL_RELAY !== "1") {
    try {
      await fetch(FORM_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          email,
          name: subscription.contactName,
          business: businessName,
          phone,
          metro,
          subscription_tier: plan.name,
          billing_interval: billingInterval,
          invoice_id: invoiceId,
          amount_usd: `$${pricing.amountDollars}`,
          portal_token: portalToken,
          message: subscription.adminNotes,
          _subject: `New TSBR Live Subscription Signup — ${businessName} (${plan.name})`,
          _template: "table",
          _captcha: "false",
        }),
      });
    } catch {
      // Non-blocking notification
    }
  }

  const entitlements = getEntitlementSummary(plan.id);

  return cors(
    json({
      ok: true,
      storageEngine: hasD1(env) ? "tsbr-d1" : "tsbr-vector",
      persistedToD1: subD1 && invD1,
      persistedToBrain: subPersisted && invPersisted,
      subscription: {
        ...subscription,
        planName: plan.name,
        planBadge: plan.badge,
        priceDisplay: pricing.display,
      },
      invoice,
      portalToken,
      entitlements,
      loginUrl: `app/admin.html?mode=client&token=${encodeURIComponent(portalToken)}`,
      billingUrl: `app/billing.html?inv=${encodeURIComponent(invoiceId)}`,
      checkoutUrl: stripeCheckoutUrl || `app/billing.html?inv=${encodeURIComponent(invoiceId)}`,
    })
  );
}
