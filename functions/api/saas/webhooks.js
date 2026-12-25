/**
 * TSBR Growth OS Automation & Webhook Engine (/api/saas/webhooks)
 * - GET: List registered outbound webhooks, supported events, and inbound trigger spec
 * - POST action="register": Register outbound webhook (n8n, Make, Zapier, Slack, GHL, HubSpot)
 * - POST action="test" | "emit": Sign with HMAC-SHA256 (X-TSBR-Signature) & dispatch event
 * - POST action="delete": Remove/archive webhook
 * - POST action="inbound-trigger": Trigger TSBR Growth OS workflows from external automations
 */

import {
  cors,
  isSafeExternalUrl,
  json,
  queryPineconeNamespace,
  requireSaasAuth,
  safeFetchExternal,
  upsertPineconeTenantRecord,
} from "./_auth.js";
import {
  dbListWebhooks,
  dbUpsertWebhook,
  recordAuditLog,
} from "./_db.js";
import { onRequestPost as runAuditPost } from "./audit-run.js";
import { onRequestPost as subsPost } from "./subscriptions.js";
import { onRequestPost as billingPost } from "./billing.js";
import { onRequestPost as serviceExecPost } from "./service-execute.js";
import { onRequestPost as teamRunPost } from "./team-run.js";
import { onRequestPost as studioPost } from "./studio.js";
import { onRequestPost as socialPost } from "./social-connect.js";
import { onRequestPost as mapsPost } from "./maps-intel.js";
import { onRequestPost as docPost } from "./doc-intel.js";

export const SUPPORTED_WEBHOOK_EVENTS = [
  "subscription.created",
  "subscription.updated",
  "invoice.created",
  "invoice.paid",
  "audit.completed",
  "service.executed",
  "lead.captured",
  "ranking.alert",
  "social.connected",
  "social.published",
  "maps.harvested",
  "doc.parsed",
];

const SEED_WEBHOOKS = [
  {
    id: "wh-tsbr-n8n-ops",
    name: "TSBR Agency Ops Automation (n8n / Make Template)",
    targetUrl: "",
    provider: "n8n",
    events: ["subscription.created", "invoice.paid", "audit.completed"],
    status: "template",
    secretPreview: "whsec_tsbr_••••••",
    createdAt: "2026-12-10T00:00:00Z",
    lastDeliveryStatus: "ready",
  },
];

async function signPayloadHmac(secret, payloadString) {
  try {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      enc.encode(String(secret || "tsbr-webhook-signing-key")),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const sigBuf = await crypto.subtle.sign("HMAC", key, enc.encode(payloadString));
    const hex = Array.from(new Uint8Array(sigBuf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    return `sha256=${hex}`;
  } catch {
    return "sha256=unavailable";
  }
}

function generateWebhookSecret() {
  const bytes = new Uint8Array(12);
  if (globalThis.crypto && crypto.getRandomValues) crypto.getRandomValues(bytes);
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `whsec_tsbr_${hex}`;
}

function isSafeWebhookUrl(raw) {
  return isSafeExternalUrl(raw, { allowHttp: true, allowLoopback: false }).ok;
}

async function loadWebhooks(env) {
  const map = new Map();
  for (const s of SEED_WEBHOOKS) map.set(s.id, { ...s });

  const d1Rows = await dbListWebhooks(env);
  if (Array.isArray(d1Rows)) {
    for (const r of d1Rows) {
      if (r && r.id) map.set(r.id, r);
    }
    return Array.from(map.values());
  }

  const hits = await queryPineconeNamespace(env, "agency-webhooks", "TSBR automation webhook endpoint", 25);
  for (const h of hits) {
    try {
      const m = String(h.text || "").match(/JSON_RECORD:(\{[\s\S]*\})/);
      if (!m) continue;
      const parsed = JSON.parse(m[1]);
      if (parsed && parsed.id) {
        if (parsed.status === "deleted") map.delete(parsed.id);
        else map.set(parsed.id, parsed);
      }
    } catch {
      // ignore malformed
    }
  }
  return Array.from(map.values());
}

async function persistWebhook(env, rec) {
  const safeRec = { ...rec };
  delete safeRec.secret;
  const d1Ok = await dbUpsertWebhook(env, safeRec);
  const vecOk = await upsertPineconeTenantRecord(env, "agency-webhooks", {
    _id: `wh:${safeRec.id}`,
    title: `${safeRec.name} — ${safeRec.provider}`,
    category: "agency-webhook",
    url: "/app/admin.html",
    text: `TSBR automation webhook ${safeRec.name} (${safeRec.provider}) events=${(safeRec.events || []).join(",")}. JSON_RECORD:${JSON.stringify(safeRec)}`,
  });
  return d1Ok || vecOk;
}

export async function onRequestOptions(context = {}) {
  return cors(new Response(null, { status: 204 }), context.request);
}

export async function onRequestGet({ request, env }) {
  const auth = await requireSaasAuth(request, env);
  if (!auth.ok) return auth.response;

  const webhooks = await loadWebhooks(env);
  return cors(
    json({
      ok: true,
      count: webhooks.length,
      supportedEvents: SUPPORTED_WEBHOOK_EVENTS,
      inboundWorkflows: ["run-audit", "provision-client", "create-invoice", "execute-service", "run-squad", "generate-infographic", "generate-audio", "publish-social", "ingest-maps"],
      webhooks,
    })
  );
}

export async function onRequestPost({ request, env }) {
  const auth = await requireSaasAuth(request, env);
  if (!auth.ok) return auth.response;

  let body;
  try {
    body = await request.json();
  } catch {
    return cors(json({ ok: false, error: "Invalid JSON body." }, 400));
  }

  const action = String(body.action || "test").trim().toLowerCase();

  // 1. Register outbound webhook endpoint
  if (action === "register") {
    const name = String(body.name || "").trim();
    const targetUrl = String(body.targetUrl || "").trim();
    const provider = String(body.provider || "custom").trim().toLowerCase();
    if (!name || !targetUrl) {
      return cors(json({ ok: false, error: "name and targetUrl are required." }, 400));
    }
    if (!isSafeWebhookUrl(targetUrl)) {
      return cors(
        json(
          {
            ok: false,
            error: "targetUrl must be a valid public HTTP(S) webhook URL (private/loopback/metadata hosts are blocked).",
          },
          400
        )
      );
    }
    const events = Array.isArray(body.events) && body.events.length
      ? body.events.filter((ev) => SUPPORTED_WEBHOOK_EVENTS.includes(ev))
      : ["subscription.created", "invoice.paid", "audit.completed"];
    const secret = String(body.secret || "").trim() || generateWebhookSecret();
    const id = `wh-${Date.now().toString(36)}`;
    const record = {
      id,
      name,
      targetUrl,
      provider,
      events: events.length ? events : ["subscription.created"],
      status: "active",
      secretPreview: `${secret.slice(0, 12)}••••`,
      createdAt: new Date().toISOString(),
      lastDeliveryStatus: "registered",
    };
    const persisted = await persistWebhook(env, record);
    await recordAuditLog(env, {
      eventType: "webhook.registered",
      actorRole: "agency-admin",
      actorId: "admin",
      targetType: "webhook",
      targetId: id,
      status: "ok",
      httpStatus: 200,
      summary: `Registered webhook ${name} (${provider}) -> ${targetUrl}`,
      meta: { events: record.events },
    });
    return cors(
      json({
        ok: true,
        persistedToBrain: persisted,
        webhook: record,
        signingSecretOnce: secret,
        signatureHeader: "X-TSBR-Signature",
      })
    );
  }

  // 2. Delete outbound webhook
  if (action === "delete") {
    const id = String(body.id || "").trim();
    if (!id) return cors(json({ ok: false, error: "id is required." }, 400));
    const persisted = await persistWebhook(env, { id, name: id, provider: "deleted", status: "deleted", events: [] });
    return cors(json({ ok: true, id, status: "deleted", persistedToBrain: persisted }));
  }

  // 3. Test or Emit signed webhook event
  if (action === "test" || action === "emit") {
    const event = SUPPORTED_WEBHOOK_EVENTS.includes(body.event) ? body.event : "subscription.created";
    const deliveryId = `del_${Date.now().toString(36)}`;
    const envelope = {
      id: deliveryId,
      event,
      source: "tsbr-growth-os",
      timestamp: new Date().toISOString(),
      data: body.data || {
        businessName: "Lone Star Industrial HVAC",
        metro: "Houston",
        planId: "multi-metro-growth",
        amountDollars: 1495,
        status: "active",
      },
    };
    const payloadStr = JSON.stringify(envelope);
    const signingKey = String(body.secret || (env && env.TSBR_WEBHOOK_SECRET) || "tsbr-growth-os-hmac");
    const signature = await signPayloadHmac(signingKey, payloadStr);
    const targetUrl = String(body.targetUrl || "").trim();
    const dryRun = Boolean(body.dryRun) || !targetUrl;

    if (dryRun) {
      return cors(
        json({
          ok: true,
          mode: "signed-dry-run",
          deliveryId,
          event,
          headers: {
            "Content-Type": "application/json",
            "X-TSBR-Event": event,
            "X-TSBR-Delivery": deliveryId,
            "X-TSBR-Signature": signature,
          },
          payload: envelope,
        })
      );
    }

    if (!isSafeWebhookUrl(targetUrl)) {
      return cors(json({ ok: false, error: "Unsafe or invalid targetUrl." }, 400));
    }

    const t0 = Date.now();
    try {
      const resp = await safeFetchExternal(
        targetUrl,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "User-Agent": "TSBR-Growth-OS-Webhooks/2.0",
            "X-TSBR-Event": event,
            "X-TSBR-Delivery": deliveryId,
            "X-TSBR-Signature": signature,
          },
          body: payloadStr,
        },
        { allowHttp: true, allowLoopback: false }
      );
      await recordAuditLog(env, {
        eventType: "webhook.dispatched",
        actorRole: "agency-admin",
        actorId: "admin",
        targetType: "webhook",
        targetId: deliveryId,
        status: resp.ok ? "ok" : "error",
        httpStatus: resp.status,
        latencyMs: Date.now() - t0,
        summary: `Webhook ${event} -> ${targetUrl} (HTTP ${resp.status})`,
        meta: { event, targetUrl, deliveryId, payload: envelope.data },
      });
      return cors(
        json({
          ok: resp.ok,
          mode: "live-dispatched",
          deliveryId,
          event,
          targetUrl,
          httpStatus: resp.status,
          signature,
        }),
        request
      );
    } catch (err) {
      await recordAuditLog(env, {
        eventType: "webhook.dispatched",
        actorRole: "agency-admin",
        actorId: "admin",
        targetType: "webhook",
        targetId: deliveryId,
        status: "error",
        httpStatus: 502,
        latencyMs: Date.now() - t0,
        summary: `Webhook ${event} FAILED -> ${targetUrl}: ${err && err.message ? err.message : "network error"}`,
        meta: { event, targetUrl, deliveryId },
      });
      return cors(
        json(
          {
            ok: false,
            mode: "live-dispatched",
            deliveryId,
            event,
            targetUrl,
            error: `Webhook delivery failed: ${err && err.message ? err.message : "network error"}`,
          },
          502
        ),
        request
      );
    }
  }

  // 4. Inbound Automation Trigger (Zapier / Make / n8n / CRM -> TSBR Growth OS)
  if (action === "inbound-trigger") {
    const workflow = String(body.workflow || "").trim().toLowerCase();
    const input = body.input || {};
    const authHeaders = new Headers({ "Content-Type": "application/json" });
    const hCode = request.headers.get("X-TSBR-Access-Code");
    const hAuth = request.headers.get("Authorization");
    if (hCode) authHeaders.set("X-TSBR-Access-Code", hCode);
    if (hAuth) authHeaders.set("Authorization", hAuth);

    const makeSubReq = (path, payload) =>
      new Request(`https://tsbr-enterprises.pages.dev${path}`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify(payload),
      });

    let subRes;
    if (workflow === "run-audit") {
      subRes = await runAuditPost({ request: makeSubReq("/api/saas/audit-run", input), env });
    } else if (workflow === "provision-client") {
      subRes = await subsPost({
        request: makeSubReq("/api/saas/subscriptions", { ...input, action: "create" }),
        env,
      });
    } else if (workflow === "create-invoice") {
      subRes = await billingPost({
        request: makeSubReq("/api/saas/billing", { ...input, action: "create-invoice" }),
        env,
      });
    } else if (workflow === "execute-service") {
      subRes = await serviceExecPost({ request: makeSubReq("/api/saas/service-execute", input), env });
    } else if (workflow === "run-squad") {
      subRes = await teamRunPost({ request: makeSubReq("/api/saas/team-run", input), env });
    } else if (workflow === "generate-infographic") {
      subRes = await studioPost({ request: makeSubReq("/api/saas/studio", { ...input, mode: "infographic" }), env });
    } else if (workflow === "generate-audio") {
      subRes = await studioPost({ request: makeSubReq("/api/saas/studio", { ...input, mode: "notebook-audio" }), env });
    } else if (workflow === "publish-social") {
      subRes = await socialPost({ request: makeSubReq("/api/saas/social-connect", { ...input, action: "publish" }), env });
    } else if (workflow === "ingest-maps") {
      subRes = await mapsPost({ request: makeSubReq("/api/saas/maps-intel", { ...input, action: "ingest" }), env });
    } else if (workflow === "ingest-doc") {
      subRes = await docPost({ request: makeSubReq("/api/saas/doc-intel", input), env });
    } else {
      return cors(
        json(
          {
            ok: false,
            error: `Unknown inbound workflow '${workflow}'. Supported: run-audit, provision-client, create-invoice, execute-service, run-squad, publish-social, ingest-maps, ingest-doc.`,
          },
          400
        )
      );
    }

    const resultData = await subRes.json().catch(() => ({ ok: false }));
    return cors(
      json(
        {
          ok: subRes.ok,
          workflow,
          triggeredAt: new Date().toISOString(),
          result: resultData,
        },
        subRes.status
      )
    );
  }

  return cors(json({ ok: false, error: `Unknown webhook action '${action}'.` }, 400));
}
