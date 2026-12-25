/**
 * TSBR Growth OS Audit Trail & Webhook Delivery Observability API (/api/saas/audit-logs).
 * - GET: Query live D1 audit_logs filtered by eventType & limit, plus summary metrics & storage engine status.
 * - POST action="record": Append an operational/admin audit entry.
 * - POST action="replay-webhook": Replay a logged webhook delivery via /api/saas/webhooks.
 */

import { cors, json, requireSaasAuth } from "./_auth.js";
import { dbListAuditLogs, hasD1, recordAuditLog } from "./_db.js";
import { onRequestPost as webhooksPost } from "./webhooks.js";

export async function onRequestOptions(context = {}) {
  return cors(new Response(null, { status: 204 }), context.request);
}

export async function onRequestGet({ request, env }) {
  const auth = await requireSaasAuth(request, env);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const eventType = String(url.searchParams.get("type") || "").trim();
  const limit = Math.min(200, Math.max(1, Number(url.searchParams.get("limit") || 50)));

  const d1Logs = await dbListAuditLogs(env, { eventType, limit });
  const logs = Array.isArray(d1Logs)
    ? d1Logs
    : [
        {
          id: "aud_bootstrap_01",
          eventType: "system.status",
          actorRole: "system",
          actorId: "tsbr-edge",
          targetType: "storage",
          targetId: "TSBR_DB",
          status: "ok",
          httpStatus: 200,
          latencyMs: 0,
          summary: "TSBR Growth OS Audit Log ready (bind Cloudflare D1 TSBR_DB for persistent ACID history)",
          meta: { d1Connected: false },
          createdAt: new Date().toISOString(),
        },
      ];

  const errorCount = logs.filter((l) => l.status === "error" || l.status === "denied" || l.status === "blocked").length;
  const eventTypes = Array.from(new Set(logs.map((l) => l.eventType))).sort();

  return cors(
    json({
      ok: true,
      d1Connected: hasD1(env),
      count: logs.length,
      errorCount,
      eventTypes,
      logs,
    }),
    request
  );
}

export async function onRequestPost({ request, env }) {
  const auth = await requireSaasAuth(request, env);
  if (!auth.ok) return auth.response;

  let body;
  try {
    body = await request.json();
  } catch {
    return cors(json({ ok: false, error: "Invalid JSON body." }, 400), request);
  }

  const action = String(body.action || "record").trim().toLowerCase();

  if (action === "replay-webhook") {
    const targetUrl = String(body.targetUrl || "").trim();
    const event = String(body.event || "subscription.created").trim();
    const data = body.data && typeof body.data === "object" ? body.data : {};
    const authHeaders = new Headers({ "Content-Type": "application/json" });
    for (const h of ["X-TSBR-Access-Code", "Authorization", "Cookie"]) {
      const v = request.headers.get(h);
      if (v) authHeaders.set(h, v);
    }
    const subReq = new Request("https://tsbr-enterprises.pages.dev/api/saas/webhooks", {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({
        action: "emit",
        event,
        targetUrl,
        dryRun: Boolean(body.dryRun) || !targetUrl,
        data,
      }),
    });
    const subRes = await webhooksPost({ request: subReq, env });
    const result = await subRes.json().catch(() => ({ ok: false }));
    return cors(json({ ok: subRes.ok, action: "replay-webhook", replay: result }, subRes.status), request);
  }

  const summary = String(body.summary || "").trim();
  if (!summary) {
    return cors(json({ ok: false, error: "summary is required." }, 400), request);
  }
  const eventType = String(body.eventType || "admin.note").trim();
  const recorded = await recordAuditLog(env, {
    eventType,
    actorRole: auth.role || "agency-admin",
    actorId: (auth.session && auth.session.email) || "admin",
    targetType: String(body.targetType || "system"),
    targetId: String(body.targetId || ""),
    status: String(body.status || "ok"),
    httpStatus: Number(body.httpStatus || 200),
    latencyMs: Number(body.latencyMs || 0),
    summary,
    meta: body.meta && typeof body.meta === "object" ? body.meta : {},
  });

  return cors(json({ ok: true, recorded, d1Connected: hasD1(env), eventType, summary }), request);
}
