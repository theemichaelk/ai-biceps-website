/**
 * TSBR Growth OS Admin & Client Portal Authentication API.
 * POST /api/saas/auth-login — enforces D1 rate limiting, verifies Agency Admin access code
 * OR live Client Portal Token (from Cloudflare D1 / TSBR Vector Brain / seed roster),
 * issues a signed HttpOnly SameSite=Strict JWT cookie (tsbr_session), records audit log,
 * and returns session metadata, active workspace URL, billing summary, and exact entitlements.
 */

import {
  requireSaasAuth,
  describePineconeStats,
  safeEqual,
  signSessionJwt,
  buildSessionCookie,
  json,
  cors,
} from "./_auth.js";
import {
  hasD1,
  checkRateLimit,
  extractClientIp,
  recordAuditLog,
} from "./_db.js";
import {
  SUBSCRIPTION_PLANS,
  ACTIVE_SERVICES,
  SAAS_MODULES,
  getEntitlementSummary,
} from "./_catalog.js";
import { fetchLiveSubscriptions } from "./subscriptions.js";
import { fetchAllInvoices } from "./billing.js";

export async function onRequestOptions(context = {}) {
  return cors(new Response(null, { status: 204 }), context.request);
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const auth = await requireSaasAuth(request, env);
  if (!auth.ok) return auth.response;

  const stats = await describePineconeStats(env);
  return cors(
    json({
      ok: true,
      authenticated: true,
      role: auth.role || "agency-admin",
      authMethod: auth.authMethod || "access-code",
      d1Connected: hasD1(env),
      admin: {
        name: "Michael K. Kaswatuka",
        title: "Founder & Principal Strategist",
        email: "hello@tsbrenterprises.com",
      },
      workspaceUrl: "/app/",
      plansCount: SUBSCRIPTION_PLANS.length,
      servicesCount: ACTIVE_SERVICES.length,
      modulesCount: SAAS_MODULES.length,
      brainStats: stats,
    }),
    request
  );
}

export async function onRequestPost(context) {
  const { request, env } = context;

  // D1-backed brute-force rate limit: 10 login attempts per 5 minutes per IP
  const ip = extractClientIp(request);
  const rl = await checkRateLimit(env, `auth-login:${ip}`, 10, 300);
  if (!rl.allowed) {
    await recordAuditLog(env, {
      eventType: "auth.rate_limited",
      actorRole: "anonymous",
      actorId: ip,
      targetType: "auth",
      targetId: "auth-login",
      status: "blocked",
      httpStatus: 429,
      summary: `Rate limit exceeded on /api/saas/auth-login from ${ip}`,
      meta: { retryAfterSec: rl.retryAfterSec },
    });
    const res = json(
      {
        ok: false,
        error: `Too many login attempts. Please wait ${rl.retryAfterSec} seconds and try again.`,
        retryAfterSec: rl.retryAfterSec,
      },
      429
    );
    const headers = new Headers(res.headers);
    headers.set("Retry-After", String(rl.retryAfterSec));
    return cors(new Response(res.body, { status: 429, headers }), request);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return cors(json({ ok: false, error: "Invalid JSON payload" }, 400), request);
  }

  const mode = String(body.mode || "admin").trim().toLowerCase();
  const email = String(body.email || "hello@tsbrenterprises.com").trim().toLowerCase();
  const accessCode = String(
    body.accessCode || request.headers.get("X-TSBR-Access-Code") || ""
  ).trim();

  if (!accessCode) {
    return cors(
      json({ ok: false, error: "Access code or client portal token is required." }, 401),
      request
    );
  }

  // Client Portal Token Login path (TSBR-CL-*)
  if (mode === "client" || accessCode.toUpperCase().startsWith("TSBR-CL-")) {
    const tokenUpper = accessCode.toUpperCase();
    const allSubs = await fetchLiveSubscriptions(env, true);
    const matched = allSubs.find((s) =>
      safeEqual(String(s.portalToken || "").toUpperCase(), tokenUpper)
    );

    if (!matched) {
      await recordAuditLog(env, {
        eventType: "auth.client_login_failed",
        actorRole: "client-subscriber",
        actorId: ip,
        targetType: "auth",
        targetId: "client-portal",
        status: "denied",
        httpStatus: 401,
        summary: "Unrecognized client portal token",
      });
      return cors(
        json(
          {
            ok: false,
            error:
              "Client portal token not recognized. Sign up for a TSBR subscription or request your active token from Mike Kaswatuka.",
          },
          401
        ),
        request
      );
    }

    if (matched.status === "archived" || matched.status === "cancelled") {
      return cors(
        json(
          {
            ok: false,
            error:
              "This client subscription is currently inactive. Contact Mike Kaswatuka at (682) 358-3942 to reactivate.",
          },
          403
        ),
        request
      );
    }

    const invoices = await fetchAllInvoices(env);
    const clientInvoices = invoices.filter(
      (i) => i.subscriptionId === matched.id || i.businessName === matched.businessName
    );
    const openInvoice =
      clientInvoices.find((i) => i.status === "open" || i.status === "overdue") ||
      clientInvoices[0] ||
      null;

    const jwt = await signSessionJwt(
      {
        sub: matched.id,
        role: "client-subscriber",
        email: matched.email || email,
        clientId: matched.id,
        planId: matched.planId,
      },
      env,
      86400
    );

    await recordAuditLog(env, {
      eventType: "auth.client_login",
      actorRole: "client-subscriber",
      actorId: matched.email || matched.id,
      targetType: "subscription",
      targetId: matched.id,
      status: "ok",
      httpStatus: 200,
      summary: `Client portal login: ${matched.businessName} (${matched.planId})`,
    });

    const baseRes = json({
      ok: true,
      authenticated: true,
      role: "client-subscriber",
      sessionIssued: true,
      workspaceUrl: "/app/",
      client: matched,
      latestInvoice: openInvoice,
      invoices: clientInvoices,
      entitlements: getEntitlementSummary(matched.planId, {
        customGrants: matched.customGrants,
        customRevokes: matched.customRevokes,
      }),
      loggedInAt: new Date().toISOString(),
    });
    const headers = new Headers(baseRes.headers);
    headers.set("Set-Cookie", buildSessionCookie(jwt, request, 86400));
    return cors(new Response(baseRes.body, { status: 200, headers }), request);
  }

  // Agency Admin Login path — validate via shared requireSaasAuth helper
  const syntheticReq = new Request(request.url, {
    method: "POST",
    headers: { "X-TSBR-Access-Code": accessCode },
  });
  const auth = await requireSaasAuth(syntheticReq, env);
  if (!auth.ok) {
    await recordAuditLog(env, {
      eventType: "auth.admin_login_failed",
      actorRole: "anonymous",
      actorId: ip,
      targetType: "auth",
      targetId: "agency-admin",
      status: "denied",
      httpStatus: 401,
      summary: `Failed admin login attempt from ${ip}`,
    });
    return auth.response;
  }

  const jwt = await signSessionJwt(
    {
      sub: "tsbr-agency-admin",
      role: "agency-admin",
      email: email || "hello@tsbrenterprises.com",
    },
    env,
    86400
  );

  await recordAuditLog(env, {
    eventType: "auth.admin_login",
    actorRole: "agency-admin",
    actorId: email || "hello@tsbrenterprises.com",
    targetType: "session",
    targetId: "tsbr_session",
    status: "ok",
    httpStatus: 200,
    summary: `Agency Admin signed in (${email || "hello@tsbrenterprises.com"})`,
  });

  const stats = await describePineconeStats(env);

  const baseRes = json({
    ok: true,
    authenticated: true,
    role: "agency-admin",
    sessionIssued: true,
    d1Connected: hasD1(env),
    admin: {
      name: "Michael K. Kaswatuka",
      title: "Agency Admin · Founder",
      email: email || "hello@tsbrenterprises.com",
    },
    workspaceUrl: "/app/",
    allServicesUnlocked: true,
    catalog: {
      plans: SUBSCRIPTION_PLANS,
      services: ACTIVE_SERVICES,
      modules: SAAS_MODULES,
    },
    brainStats: stats,
    loggedInAt: new Date().toISOString(),
  });
  const headers = new Headers(baseRes.headers);
  headers.set("Set-Cookie", buildSessionCookie(jwt, request, 86400));
  return cors(new Response(baseRes.body, { status: 200, headers }), request);
}
