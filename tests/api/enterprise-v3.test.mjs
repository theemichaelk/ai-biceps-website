/**
 * TSBR Growth OS Enterprise v3 TDD Contract Suite:
 * 1) Cloudflare D1 ACID Repository CRUD (subscriptions, invoices, webhooks, social, audit_logs, rate_limits)
 * 2) Signed HttpOnly JWT cookies (sign/verify, auth-login Set-Cookie, cookie-authenticated SaaS calls, auth-logout)
 * 3) Origin-restricted CORS allowlist (allows TSBR origins + credentials; blocks evil origins)
 * 4) D1 sliding-window Rate Limiting (429 + Retry-After on auth-login and public ask)
 * 5) Signed Stripe Webhook (/api/stripe-webhook HMAC-SHA256 + 5-min replay protection + D1 invoice settlement)
 * 6) Unified SSRF guards (obfuscated decimal IP / IPv4-mapped IPv6 / cloud metadata blocked across webhooks, social, maps, llm router)
 * 7) Audit Logs API (/api/saas/audit-logs + cli-exec `logs` command)
 */

import assert from "node:assert/strict";
import {
  signSessionJwt,
  verifySessionJwt,
  isAllowedCorsOrigin,
  isSafeExternalUrl,
  cors,
  json,
} from "../../functions/api/saas/_auth.js";
import {
  dbUpsertSubscription,
  dbListSubscriptions,
  dbUpsertInvoice,
  dbListInvoices,
  recordAuditLog,
  dbListAuditLogs,
  checkRateLimit,
} from "../../functions/api/saas/_db.js";
import { onRequestPost as loginPost, onRequestGet as loginGet } from "../../functions/api/saas/auth-login.js";
import { onRequestPost as logoutPost } from "../../functions/api/saas/auth-logout.js";
import { onRequestPost as subsPost, onRequestGet as subsGet } from "../../functions/api/saas/subscriptions.js";
import { onRequestGet as auditLogsGet, onRequestPost as auditLogsPost } from "../../functions/api/saas/audit-logs.js";
import { onRequestPost as askPost } from "../../functions/api/ask.js";
import {
  onRequestPost as stripeWebhookPost,
  computeStripeHmacHex,
} from "../../functions/api/stripe-webhook.js";
import { onRequestPost as webhooksPost } from "../../functions/api/saas/webhooks.js";
import { onRequestPost as socialPost } from "../../functions/api/saas/social-connect.js";
import { onRequestPost as mapsPost } from "../../functions/api/saas/maps-intel.js";
import { isSafeAgyBridgeUrl } from "../../functions/api/saas/_llm_router.js";
import { onRequestPost as cliExecPost } from "../../functions/api/saas/cli-exec.js";

/** Lightweight in-memory Cloudflare D1 mock supporting prepared statements for unit tests */
function createMockD1() {
  const tables = {
    subscriptions: new Map(),
    invoices: new Map(),
    webhooks: new Map(),
    social_connections: new Map(),
    audit_logs: [],
    rate_limits: new Map(),
  };

  function prepare(sql) {
    const clean = sql.replace(/\s+/g, " ").trim();
    const stmt = {
      params: [],
      bind(...args) {
        this.params = args;
        return this;
      },
      async run() {
        const p = this.params;
        if (clean.startsWith("INSERT INTO subscriptions")) {
          tables.subscriptions.set(p[0], {
            id: p[0], business_name: p[1], contact_name: p[2], email: p[3], metro: p[4], vertical: p[5],
            plan_id: p[6], billing_interval: p[7], status: p[8], billing_status: p[9], branches: p[10],
            custom_monthly_rate: p[11], tenant_namespace: p[12], portal_token: p[13],
            custom_grants_json: p[14], custom_revokes_json: p[15], notes: p[16], created_at: p[17], updated_at: p[18],
          });
        } else if (clean.startsWith("UPDATE subscriptions SET billing_status = ?1, status = ?2")) {
          const row = tables.subscriptions.get(p[3]);
          if (row) { row.billing_status = p[0]; row.status = p[1]; row.updated_at = p[2]; }
        } else if (clean.startsWith("UPDATE subscriptions SET billing_status = ?1, updated_at")) {
          const row = tables.subscriptions.get(p[2]);
          if (row) { row.billing_status = p[0]; row.updated_at = p[1]; }
        } else if (clean.startsWith("INSERT INTO invoices")) {
          tables.invoices.set(p[0], {
            id: p[0], subscription_id: p[1], business_name: p[2], email: p[3], metro: p[4],
            plan_id: p[5], plan_name: p[6], billing_interval: p[7], amount_dollars: p[8], amount_cents: p[9],
            setup_fee: p[10], discount: p[11], status: p[12], payment_method: p[13], stripe_session_id: p[14],
            stripe_payment_intent: p[15], receipt_id: p[16], due_date: p[17], paid_at: p[18], notes: p[19],
            created_at: p[20], updated_at: p[21],
          });
        } else if (clean.startsWith("INSERT INTO audit_logs")) {
          tables.audit_logs.unshift({
            id: p[0], event_type: p[1], actor_role: p[2], actor_id: p[3], target_type: p[4], target_id: p[5],
            status: p[6], http_status: p[7], latency_ms: p[8], summary: p[9], meta_json: p[10], created_at: p[11],
          });
        } else if (clean.startsWith("INSERT INTO rate_limits")) {
          tables.rate_limits.set(p[0], { bucket_key: p[0], hits: 1, window_start: p[1] });
        } else if (clean.startsWith("UPDATE rate_limits SET hits = ?1")) {
          const r = tables.rate_limits.get(p[1]);
          if (r) r.hits = p[0];
        }
        return { success: true };
      },
      async first() {
        const p = this.params;
        if (clean.includes("FROM rate_limits")) return tables.rate_limits.get(p[0]) || null;
        if (clean.includes("FROM subscriptions WHERE id =")) return tables.subscriptions.get(p[0]) || null;
        if (clean.includes("FROM invoices WHERE id =")) return tables.invoices.get(p[0]) || null;
        return null;
      },
      async all() {
        const p = this.params;
        if (clean.includes("FROM subscriptions")) {
          const rows = Array.from(tables.subscriptions.values());
          return { results: clean.includes("status != 'archived'") ? rows.filter((r) => r.status !== "archived") : rows };
        }
        if (clean.includes("FROM invoices")) return { results: Array.from(tables.invoices.values()) };
        if (clean.includes("FROM audit_logs WHERE event_type")) {
          return { results: tables.audit_logs.filter((r) => r.event_type === p[0]).slice(0, p[1]) };
        }
        if (clean.includes("FROM audit_logs")) return { results: tables.audit_logs.slice(0, p[0] || 50) };
        if (clean.includes("FROM webhooks")) return { results: Array.from(tables.webhooks.values()) };
        if (clean.includes("FROM social_connections")) return { results: Array.from(tables.social_connections.values()) };
        return { results: [] };
      },
    };
    return stmt;
  }

  return { prepare, _tables: tables };
}

const mockD1 = createMockD1();
const env = {
  TSBR_DB: mockD1,
  TSBR_SAAS_ACCESS_CODE: "TSBR-TEST-2026",
  TSBR_SESSION_SECRET: "tsbr-test-hmac-secret-32bytes-xyz",
  STRIPE_WEBHOOK_SECRET: "whsec_test_stripe_secret_12345",
};

let passed = 0;
function check(name, cond) {
  assert.ok(cond, `FAILED: ${name}`);
  passed++;
  console.log(`  [PASS] ${name}`);
}

console.log("=== TSBR Growth OS Enterprise v3 TDD Tests ===");

// 1. D1 ACID Subscriptions, Invoices & Audit Logs
{
  const okSub = await dbUpsertSubscription(env, {
    id: "sub-d1-test",
    businessName: "Trinity Industrial Steel",
    contactName: "Elena Garza",
    email: "ops@trinitysteel.example",
    metro: "Dallas",
    vertical: "Steel Fabrication",
    planId: "multi-metro-growth",
    billingInterval: "monthly",
    status: "active",
    billingStatus: "pending-payment",
    branches: 3,
    tenantNamespace: "tenant-trinity-industrial-steel",
    portalToken: "TSBR-CL-TRIN99",
  });
  check("D1 upsert subscription succeeds", okSub === true);
  const subs = await dbListSubscriptions(env);
  check("D1 list subscriptions returns persisted ACID row", subs.some((s) => s.id === "sub-d1-test" && s.source === "tsbr-d1"));

  const okInv = await dbUpsertInvoice(env, {
    id: "INV-TSBR-D1TEST",
    subscriptionId: "sub-d1-test",
    businessName: "Trinity Industrial Steel",
    email: "ops@trinitysteel.example",
    metro: "Dallas",
    planId: "multi-metro-growth",
    planName: "Multi-Metro Growth",
    billingInterval: "monthly",
    amountDollars: 1495,
    amountCents: 149500,
    status: "open",
  });
  check("D1 upsert invoice succeeds", okInv === true);
  const invs = await dbListInvoices(env);
  check("D1 list invoices returns persisted ACID row", invs.some((i) => i.id === "INV-TSBR-D1TEST" && i.status === "open"));

  await recordAuditLog(env, { eventType: "test.boot", summary: "Enterprise v3 test boot" });
  const logs = await dbListAuditLogs(env, { eventType: "test.boot", limit: 5 });
  check("D1 audit_logs records and filters events", logs.length === 1 && logs[0].eventType === "test.boot");
}

// 2. Signed HttpOnly JWT Session + auth-login + cookie-auth + auth-logout
{
  const tok = await signSessionJwt({ sub: "admin", role: "agency-admin" }, env, 3600);
  const decoded = await verifySessionJwt(tok, env);
  check("JWT sign + verify round-trip succeeds", decoded && decoded.role === "agency-admin");
  const tampered = await verifySessionJwt(tok.slice(0, -4) + "AAAA", env);
  check("Tampered JWT rejected", tampered === null);

  const loginReq = new Request("https://tsbr-enterprises.pages.dev/api/saas/auth-login", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://tsbr-enterprises.pages.dev", "CF-Connecting-IP": "203.0.113.10" },
    body: JSON.stringify({ mode: "admin", accessCode: "TSBR-TEST-2026" }),
  });
  const loginRes = await loginPost({ request: loginReq, env });
  const setCookie = loginRes.headers.get("Set-Cookie") || "";
  const loginData = await loginRes.json();
  check("auth-login returns 200 + HttpOnly Secure SameSite=Strict tsbr_session cookie", loginRes.status === 200 && loginData.sessionIssued === true && setCookie.includes("tsbr_session=") && setCookie.includes("HttpOnly") && setCookie.includes("SameSite=Strict") && setCookie.includes("Secure"));

  // Extract cookie pair and call GET /api/saas/auth-login WITHOUT X-TSBR-Access-Code header!
  const cookiePair = setCookie.split(";")[0];
  const meReq = new Request("https://tsbr-enterprises.pages.dev/api/saas/auth-login", {
    method: "GET",
    headers: { Cookie: cookiePair, Origin: "https://tsbr-enterprises.pages.dev" },
  });
  const meRes = await loginGet({ request: meReq, env });
  const meData = await meRes.json();
  check("Cookie-only authenticated GET /api/saas/auth-login succeeds", meRes.status === 200 && meData.authMethod === "session-cookie" && meData.d1Connected === true);

  // Logout clears cookie
  const outRes = await logoutPost({ request: new Request("https://tsbr-enterprises.pages.dev/api/saas/auth-logout", { method: "POST" }), env });
  check("auth-logout clears tsbr_session with Max-Age=0", outRes.status === 200 && (outRes.headers.get("Set-Cookie") || "").includes("Max-Age=0"));
}

// 3. Origin-Restricted CORS Allowlist
{
  check("CORS allows https://tsbrenterprises.com", isAllowedCorsOrigin("https://tsbrenterprises.com") === true);
  check("CORS allows preview subdomains", isAllowedCorsOrigin("https://abc123.tsbr-enterprises.pages.dev") === true);
  check("CORS rejects evil origin", isAllowedCorsOrigin("https://evil-attacker.example") === false);

  const evilReq = new Request("https://tsbr-enterprises.pages.dev/api/saas/subscriptions", {
    headers: { Origin: "https://evil-attacker.example" },
  });
  const evilCors = cors(json({ ok: true }), evilReq);
  check("CORS never echoes disallowed origin or wildcard *", evilCors.headers.get("Access-Control-Allow-Origin") === "https://tsbrenterprises.com" && evilCors.headers.get("Access-Control-Allow-Credentials") === null);

  const goodReq = new Request("https://tsbr-enterprises.pages.dev/api/saas/subscriptions", {
    headers: { Origin: "https://tsbr-enterprises.pages.dev" },
  });
  const goodCors = cors(json({ ok: true }), goodReq);
  check("CORS echoes allowed origin with Allow-Credentials=true", goodCors.headers.get("Access-Control-Allow-Origin") === "https://tsbr-enterprises.pages.dev" && goodCors.headers.get("Access-Control-Allow-Credentials") === "true");
}

// 4. D1 Sliding-Window Rate Limiting (429 + Retry-After)
{
  for (let i = 0; i < 3; i++) {
    const r = await checkRateLimit(env, "unit-bucket", 3, 60);
    assert.equal(r.allowed, true);
  }
  const blocked = await checkRateLimit(env, "unit-bucket", 3, 60);
  check("D1 rate limiter blocks 4th hit beyond max=3", blocked.allowed === false && blocked.retryAfterSec > 0);

  // Trigger 429 on auth-login after 10 requests from same IP
  let saw429 = false;
  for (let i = 0; i < 12; i++) {
    const req = new Request("https://tsbr-enterprises.pages.dev/api/saas/auth-login", {
      method: "POST",
      headers: { "Content-Type": "application/json", "CF-Connecting-IP": "198.51.100.77" },
      body: JSON.stringify({ mode: "admin", accessCode: "WRONG" }),
    });
    const r = await loginPost({ request: req, env });
    if (r.status === 429 && Number(r.headers.get("Retry-After")) > 0) {
      saw429 = true;
      break;
    }
  }
  check("auth-login enforces D1 brute-force rate limit (HTTP 429 + Retry-After)", saw429);
}

// 5. Signed Stripe Webhook Verification & Atomic D1 Settlement
{
  const payloadObj = {
    id: "evt_tsbr_paid_001",
    type: "checkout.session.completed",
    data: {
      object: {
        id: "cs_live_abc123",
        client_reference_id: "INV-TSBR-D1TEST",
        payment_intent: "pi_live_987654",
      },
    },
  };
  const rawBody = JSON.stringify(payloadObj);
  const nowSec = Math.floor(Date.now() / 1000);
  const validHex = await computeStripeHmacHex(env.STRIPE_WEBHOOK_SECRET, `${nowSec}.${rawBody}`);

  // Reject bad signature
  const badRes = await stripeWebhookPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/stripe-webhook", {
      method: "POST",
      headers: { "Stripe-Signature": `t=${nowSec},v1=0000deadbeef` },
      body: rawBody,
    }),
    env,
  });
  check("Stripe webhook rejects invalid HMAC signature (401)", badRes.status === 401);

  // Reject stale replay (> 5 min old)
  const oldTs = nowSec - 600;
  const oldHex = await computeStripeHmacHex(env.STRIPE_WEBHOOK_SECRET, `${oldTs}.${rawBody}`);
  const staleRes = await stripeWebhookPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/stripe-webhook", {
      method: "POST",
      headers: { "Stripe-Signature": `t=${oldTs},v1=${oldHex}` },
      body: rawBody,
    }),
    env,
  });
  check("Stripe webhook rejects expired replay timestamp (401)", staleRes.status === 401);

  // Accept valid signature and atomically settle invoice + subscription in D1
  const okRes = await stripeWebhookPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/stripe-webhook", {
      method: "POST",
      headers: { "Stripe-Signature": `t=${nowSec},v1=${validHex}` },
      body: rawBody,
    }),
    env,
  });
  const okData = await okRes.json();
  check("Stripe webhook settles invoice + syncs subscription in D1", okRes.status === 200 && okData.invoiceSettled === true && okData.subscriptionSynced === true);

  const settledInvs = await dbListInvoices(env);
  const settledSub = (await dbListSubscriptions(env)).find((s) => s.id === "sub-d1-test");
  check("D1 invoice is marked paid & subscription billingStatus=paid", settledInvs.find((i) => i.id === "INV-TSBR-D1TEST").status === "paid" && settledSub.billingStatus === "paid");
}

// 6. Unified SSRF Protections across Webhooks, Social, Maps, LLM Bridge
{
  check("isSafeExternalUrl blocks decimal IP obfuscation (2130706433)", !isSafeExternalUrl("https://2130706433/admin").ok);
  check("isSafeExternalUrl blocks IPv4-mapped IPv6 (::ffff:127.0.0.1)", !isSafeExternalUrl("https://[::ffff:127.0.0.1]/").ok);
  check("isSafeAgyBridgeUrl blocks metadata IP & allows local loopback", !isSafeAgyBridgeUrl("http://169.254.169.254/latest") && isSafeAgyBridgeUrl("http://127.0.0.1:8788"));

  const authH = { "Content-Type": "application/json", "X-TSBR-Access-Code": "TSBR-TEST-2026" };
  const whSsrf = await webhooksPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/webhooks", {
      method: "POST",
      headers: authH,
      body: JSON.stringify({ action: "register", name: "Bad", targetUrl: "http://[::ffff:169.254.169.254]/latest" }),
    }),
    env,
  });
  check("webhooks.js blocks obfuscated IPv4-mapped metadata SSRF (400)", whSsrf.status === 400);

  const socSsrf = await socialPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/social-connect", {
      method: "POST",
      headers: authH,
      body: JSON.stringify({ action: "connect", channelId: "twitter", webhookUrl: "http://2130706433/hook" }),
    }),
    env,
  });
  check("social-connect.js blocks decimal-IP SSRF (400)", socSsrf.status === 400);

  const mapSsrf = await mapsPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/maps-intel", {
      method: "POST",
      headers: authH,
      body: JSON.stringify({ action: "start-job", workerUrl: "http://172.16.0.5:8080" }),
    }),
    env,
  });
  check("maps-intel.js blocks RFC1918 172.16.x worker SSRF (400)", mapSsrf.status === 400);
}

// 7. Audit Logs Endpoint + CLI Runner `logs` Command
{
  const authH = { "Content-Type": "application/json", "X-TSBR-Access-Code": "TSBR-TEST-2026" };
  const getRes = await auditLogsGet({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/audit-logs?limit=20", { headers: authH }),
    env,
  });
  const getData = await getRes.json();
  check("GET /api/saas/audit-logs returns live D1 logs", getRes.status === 200 && getData.d1Connected === true && getData.logs.length >= 3);

  const cliRes = await cliExecPost({
    request: new Request("https://tsbr-enterprises.pages.dev/api/saas/cli-exec", {
      method: "POST",
      headers: authH,
      body: JSON.stringify({ command: "logs", args: { limit: 10 } }),
    }),
    env,
  });
  const cliData = await cliRes.json();
  check("POST /api/saas/cli-exec command=logs succeeds", cliRes.status === 200 && cliData.ok === true && Array.isArray(cliData.data.logs));
}

console.log(`ENTERPRISE_V3_TESTS_PASSED (${passed}/${passed})`);
