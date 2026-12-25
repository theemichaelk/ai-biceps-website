/**
 * TSBR Growth OS Session Logout Endpoint.
 * POST /api/saas/auth-logout — clears the HttpOnly tsbr_session JWT cookie.
 */

import { clearSessionCookie, cors, json } from "./_auth.js";
import { recordAuditLog } from "./_db.js";

export async function onRequestOptions({ request }) {
  return cors(new Response(null, { status: 204 }), request);
}

export async function onRequestPost({ request, env }) {
  await recordAuditLog(env, {
    eventType: "auth.logout",
    actorRole: "agency-admin",
    actorId: "session",
    targetType: "session",
    targetId: "tsbr_session",
    status: "ok",
    httpStatus: 200,
    summary: "Session cookie cleared via /api/saas/auth-logout",
  });
  const res = json({ ok: true, authenticated: false, loggedOutAt: new Date().toISOString() });
  const headers = new Headers(res.headers);
  headers.set("Set-Cookie", clearSessionCookie(request));
  return cors(new Response(res.body, { status: 200, headers }), request);
}
