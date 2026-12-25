/**
 * TSBR Hosted Client Invoice & Live Payment Checkout Endpoint.
 * GET  /api/billing-checkout?inv=INV-... — loads invoice & plan entitlements for /app/billing.html
 * POST /api/billing-checkout — initiates live Stripe Checkout (if configured) OR settles
 *      authorized ACH/Card billing confirmation, marks invoice paid, and activates the client subscription.
 */

import { json, cors } from "./saas/_auth.js";
import { recordAuditLog } from "./saas/_db.js";
import { getEntitlementSummary } from "./saas/_catalog.js";
import {
  fetchAllInvoices,
  persistInvoice,
  syncSubscriptionBillingStatus,
  createStripeCheckoutSession,
} from "./saas/billing.js";

const FORM_ENDPOINT = "https://formsubmit.co/ajax/hello@tsbrenterprises.com";

export async function onRequestOptions() {
  return cors(new Response(null, { status: 204 }));
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const invId = String(url.searchParams.get("inv") || "").trim();

  const invoices = await fetchAllInvoices(env);
  const invoice = invId ? invoices.find((i) => i.id === invId) : invoices[0];

  if (!invoice) {
    return cors(json({ ok: false, error: `Invoice ${invId} not found.` }, 404));
  }

  return cors(
    json({
      ok: true,
      stripeConfigured: Boolean(env && env.STRIPE_SECRET_KEY),
      invoice,
      entitlements: getEntitlementSummary(invoice.planId),
    })
  );
}

export async function onRequestPost(context) {
  const { request, env } = context;

  let body;
  try {
    body = await request.json();
  } catch {
    return cors(json({ ok: false, error: "Invalid JSON payload" }, 400));
  }

  const invoiceId = String(body.invoiceId || "").trim();
  const mode = String(body.mode || "authorize").trim().toLowerCase();
  if (!invoiceId) {
    return cors(json({ ok: false, error: "invoiceId is required." }, 400));
  }

  const invoices = await fetchAllInvoices(env);
  const existing = invoices.find((i) => i.id === invoiceId);
  if (!existing) {
    return cors(json({ ok: false, error: `Invoice ${invoiceId} not found.` }, 404));
  }

  const reqOrigin = new URL(request.url).origin;

  // Live Stripe Checkout Redirect if Stripe Secret Key is configured
  if (mode === "stripe" && env && env.STRIPE_SECRET_KEY && existing.amountCents > 0) {
    const checkoutUrl = await createStripeCheckoutSession(env, {
      invoiceId: existing.id,
      businessName: existing.businessName,
      email: existing.email,
      planName: `${existing.planName} (${existing.billingInterval})`,
      amountCents: existing.amountCents,
      recurring: existing.billingInterval === "monthly" || existing.billingInterval === "yearly",
      interval: existing.billingInterval === "yearly" ? "year" : "month",
      successUrl: `${reqOrigin}/app/billing.html?inv=${encodeURIComponent(existing.id)}&paid=1`,
      cancelUrl: `${reqOrigin}/app/billing.html?inv=${encodeURIComponent(existing.id)}`,
    });
    if (checkoutUrl) {
      return cors(json({ ok: true, mode: "stripe", redirectUrl: checkoutUrl }));
    }
  }

  // Client Billing Authorization / Payment Settlement (never accepts/stores raw PAN or CVV)
  const payerName = String(body.payerName || existing.contactName || "").trim();
  const payerEmail = String(body.payerEmail || existing.email || "").trim().toLowerCase();
  const paymentMethod = String(body.paymentMethod || "ACH / Corporate Card Authorization").trim();
  const referenceNote = String(body.referenceNote || "").trim().slice(0, 120);

  if (!payerName || !payerEmail || !payerEmail.includes("@")) {
    return cors(json({ ok: false, error: "Authorized billing name and email are required." }, 400));
  }

  const nowIso = new Date().toISOString();
  const receiptId = `RCPT-${String(Date.now()).slice(-6)}`;
  const updated = {
    ...existing,
    status: "paid",
    paidAt: nowIso,
    receiptId,
    paymentMethod: referenceNote ? `${paymentMethod} (${referenceNote})` : paymentMethod,
    payerName,
    payerEmail,
    updatedAt: nowIso,
  };

  const persisted = await persistInvoice(env, updated);
  const subscriptionSynced = await syncSubscriptionBillingStatus(
    env,
    updated.subscriptionId,
    "paid",
    "active"
  );
  await recordAuditLog(env, {
    eventType: "invoice.settled",
    actorRole: "client-subscriber",
    actorId: payerEmail,
    targetType: "invoice",
    targetId: updated.id,
    status: "ok",
    httpStatus: 200,
    summary: `Client settled invoice ${updated.id} (${updated.businessName}, $${updated.amountDollars})`,
    meta: { receiptId, paymentMethod: updated.paymentMethod, subscriptionSynced },
  });

  if (!env || env.TSBR_SKIP_EMAIL_RELAY !== "1") {
    try {
      await fetch(FORM_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          email: payerEmail,
          name: payerName,
          business: updated.businessName,
          invoice_id: updated.id,
          receipt_id: receiptId,
          amount_usd: `$${updated.amountDollars}`,
          payment_method: updated.paymentMethod,
          _subject: `TSBR Invoice Paid — ${updated.id} (${updated.businessName} · $${updated.amountDollars})`,
          _template: "table",
          _captcha: "false",
        }),
      });
    } catch {
      // Non-blocking receipt notification
    }
  }

  return cors(
    json({
      ok: true,
      mode: "settled",
      persistedToBrain: persisted,
      subscriptionSynced,
      receiptId,
      invoice: updated,
    })
  );
}
