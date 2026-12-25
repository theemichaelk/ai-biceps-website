/**
 * TSBR Enterprises Signed Stripe Webhook Handler (/api/stripe-webhook).
 * Verifies Stripe-Signature (HMAC-SHA256 + 5-minute replay tolerance) using
 * env.STRIPE_WEBHOOK_SECRET, atomically settles matching invoices and activates
 * client subscriptions in Cloudflare D1 + TSBR Vector Brain, and records audit logs.
 */

import { safeEqual, json } from "./saas/_auth.js";
import { recordAuditLog } from "./saas/_db.js";
import {
  fetchAllInvoices,
  persistInvoice,
  syncSubscriptionBillingStatus,
} from "./saas/billing.js";

const REPLAY_TOLERANCE_SEC = 300;

export function parseStripeSignatureHeader(headerValue) {
  const raw = String(headerValue || "").trim();
  if (!raw) return null;
  let timestamp = 0;
  const signatures = [];
  for (const part of raw.split(",")) {
    const [k, v] = part.split("=").map((s) => String(s || "").trim());
    if (k === "t") timestamp = Number(v || 0);
    else if (k === "v1" && v) signatures.push(v.toLowerCase());
  }
  if (!timestamp || !signatures.length) return null;
  return { timestamp, signatures };
}

export async function computeStripeHmacHex(secret, signedPayload) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(String(secret || "")),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, enc.encode(signedPayload));
  return Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function verifyStripeWebhookSignature(rawBody, sigHeader, secret, nowSec = Math.floor(Date.now() / 1000)) {
  if (!secret) {
    return { ok: false, error: "STRIPE_WEBHOOK_SECRET is not configured on the server." };
  }
  const parsed = parseStripeSignatureHeader(sigHeader);
  if (!parsed) {
    return { ok: false, error: "Missing or malformed Stripe-Signature header." };
  }
  if (Math.abs(nowSec - parsed.timestamp) > REPLAY_TOLERANCE_SEC) {
    return { ok: false, error: "Stripe-Signature timestamp outside 5-minute replay tolerance." };
  }
  const expected = await computeStripeHmacHex(secret, `${parsed.timestamp}.${rawBody}`);
  const matched = parsed.signatures.some((sig) => safeEqual(sig, expected));
  if (!matched) {
    return { ok: false, error: "Invalid Stripe-Signature HMAC digest." };
  }
  return { ok: true, timestamp: parsed.timestamp };
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const rawBody = await request.text();
  const sigHeader = request.headers.get("Stripe-Signature") || "";
  const secret = String((env && env.STRIPE_WEBHOOK_SECRET) || "").trim();

  const verified = await verifyStripeWebhookSignature(rawBody, sigHeader, secret);
  if (!verified.ok) {
    await recordAuditLog(env, {
      eventType: "stripe.webhook_rejected",
      actorRole: "stripe-webhook",
      actorId: "stripe",
      targetType: "billing",
      targetId: "stripe-webhook",
      status: "denied",
      httpStatus: secret ? 401 : 503,
      summary: verified.error,
    });
    return json({ ok: false, error: verified.error }, secret ? 401 : 503);
  }

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return json({ ok: false, error: "Invalid Stripe JSON payload." }, 400);
  }

  const eventType = String(event.type || "").trim();
  const eventId = String(event.id || `evt_${Date.now().toString(36)}`);
  const obj = (event.data && event.data.object) || {};
  const invoiceId = String(
    obj.client_reference_id ||
      (obj.metadata && (obj.metadata.invoiceId || obj.metadata.invoice_id)) ||
      ""
  ).trim();
  const paymentIntent = String(obj.payment_intent || obj.id || "").trim();
  const sessionId = String(obj.id || "").trim();

  if (
    eventType === "checkout.session.completed" ||
    eventType === "payment_intent.succeeded"
  ) {
    let matchedInvoice = null;
    let subscriptionSynced = false;
    if (invoiceId) {
      const invoices = await fetchAllInvoices(env);
      const existing = invoices.find((i) => i.id === invoiceId);
      if (existing) {
        const nowIso = new Date().toISOString();
        matchedInvoice = {
          ...existing,
          status: "paid",
          paidAt: nowIso,
          paymentMethod: "Stripe Verified Checkout",
          stripeSessionId: sessionId || existing.stripeSessionId || "",
          stripePaymentIntent: paymentIntent || existing.stripePaymentIntent || "",
          receiptId: existing.receiptId || `STRP-${eventId.slice(-8).toUpperCase()}`,
          updatedAt: nowIso,
        };
        await persistInvoice(env, matchedInvoice);
        if (matchedInvoice.subscriptionId) {
          subscriptionSynced = await syncSubscriptionBillingStatus(
            env,
            matchedInvoice.subscriptionId,
            "paid",
            "active"
          );
        }
      }
    }

    await recordAuditLog(env, {
      eventType: `stripe.${eventType}`,
      actorRole: "stripe-webhook",
      actorId: eventId,
      targetType: "invoice",
      targetId: invoiceId || sessionId,
      status: "ok",
      httpStatus: 200,
      summary: matchedInvoice
        ? `Stripe settled invoice ${matchedInvoice.id} (${matchedInvoice.businessName}, $${matchedInvoice.amountDollars})`
        : `Stripe event ${eventType} received (no matching local invoice id)`,
      meta: { eventId, invoiceId, paymentIntent, subscriptionSynced },
    });

    return json({
      ok: true,
      received: true,
      eventId,
      eventType,
      invoiceSettled: Boolean(matchedInvoice),
      invoiceId: matchedInvoice ? matchedInvoice.id : invoiceId,
      subscriptionSynced,
    });
  }

  if (eventType === "invoice.payment_failed" || eventType === "payment_intent.payment_failed") {
    let subscriptionSynced = false;
    if (invoiceId) {
      const invoices = await fetchAllInvoices(env);
      const existing = invoices.find((i) => i.id === invoiceId);
      if (existing) {
        const nowIso = new Date().toISOString();
        const updated = { ...existing, status: "overdue", updatedAt: nowIso };
        await persistInvoice(env, updated);
        if (updated.subscriptionId) {
          subscriptionSynced = await syncSubscriptionBillingStatus(
            env,
            updated.subscriptionId,
            "past_due",
            null
          );
        }
      }
    }

    await recordAuditLog(env, {
      eventType: `stripe.${eventType}`,
      actorRole: "stripe-webhook",
      actorId: eventId,
      targetType: "invoice",
      targetId: invoiceId || sessionId,
      status: "warn",
      httpStatus: 200,
      summary: `Stripe payment failure logged for ${invoiceId || sessionId}`,
      meta: { eventId, invoiceId, subscriptionSynced },
    });

    return json({
      ok: true,
      received: true,
      eventId,
      eventType,
      markedOverdue: Boolean(invoiceId),
      subscriptionSynced,
    });
  }

  await recordAuditLog(env, {
    eventType: `stripe.${eventType || "unknown"}`,
    actorRole: "stripe-webhook",
    actorId: eventId,
    targetType: "billing",
    targetId: eventId,
    status: "ignored",
    httpStatus: 200,
    summary: `Ignored unhandled Stripe webhook event ${eventType}`,
  });

  return json({ ok: true, received: true, eventId, eventType, handled: false });
}
