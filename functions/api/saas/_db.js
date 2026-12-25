/**
 * TSBR Growth OS Cloudflare D1 Relational ACID Repository Layer.
 * Primary source of truth for subscriptions, invoices, webhooks, social connections,
 * audit logs, and sliding-window rate limits.
 * Gracefully degrades to null/no-op when env.TSBR_DB is unbound (e.g. unit tests).
 */

export function hasD1(env) {
  return Boolean(env && env.TSBR_DB && typeof env.TSBR_DB.prepare === "function");
}

function safeJsonParse(str, fallback) {
  try {
    const parsed = JSON.parse(String(str || ""));
    return parsed !== null && parsed !== undefined ? parsed : fallback;
  } catch {
    return fallback;
  }
}

/* ===========================
 * 1. SUBSCRIPTIONS (ACID)
 * =========================== */

function rowToSubscription(r) {
  if (!r) return null;
  return {
    id: r.id,
    businessName: r.business_name,
    contactName: r.contact_name || "Client Stakeholder",
    email: r.email || "",
    phone: "",
    website: "https://tsbrenterprises.com",
    metro: r.metro || "Houston",
    vertical: r.vertical || "Commercial B2B",
    branches: Number(r.branches || 1),
    planId: r.plan_id,
    billingInterval: r.billing_interval || "monthly",
    customMonthlyRate: Number(r.custom_monthly_rate || 0) > 0 ? Number(r.custom_monthly_rate) : null,
    status: r.status || "active",
    billingStatus: r.billing_status || "pending-payment",
    tenantNamespace: r.tenant_namespace,
    portalToken: r.portal_token,
    customGrants: safeJsonParse(r.custom_grants_json, []),
    customRevokes: safeJsonParse(r.custom_revokes_json, []),
    adminNotes: r.notes || "",
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    source: "tsbr-d1",
  };
}

export async function dbListSubscriptions(env, includeArchived = false) {
  if (!hasD1(env)) return null;
  try {
    const sql = includeArchived
      ? "SELECT * FROM subscriptions ORDER BY updated_at DESC"
      : "SELECT * FROM subscriptions WHERE status != 'archived' ORDER BY updated_at DESC";
    const res = await env.TSBR_DB.prepare(sql).all();
    return ((res && res.results) || []).map(rowToSubscription);
  } catch (err) {
    console.error("D1 dbListSubscriptions error:", err);
    return null;
  }
}

export async function dbGetSubscriptionById(env, id) {
  if (!hasD1(env) || !id) return null;
  try {
    const row = await env.TSBR_DB.prepare("SELECT * FROM subscriptions WHERE id = ?1 LIMIT 1")
      .bind(String(id))
      .first();
    return rowToSubscription(row);
  } catch (err) {
    console.error("D1 dbGetSubscriptionById error:", err);
    return null;
  }
}

export async function dbGetSubscriptionByPortalToken(env, token) {
  if (!hasD1(env) || !token) return null;
  try {
    const row = await env.TSBR_DB.prepare("SELECT * FROM subscriptions WHERE UPPER(portal_token) = UPPER(?1) LIMIT 1")
      .bind(String(token).trim())
      .first();
    return rowToSubscription(row);
  } catch (err) {
    console.error("D1 dbGetSubscriptionByPortalToken error:", err);
    return null;
  }
}

export async function dbUpsertSubscription(env, sub) {
  if (!hasD1(env) || !sub || !sub.id) return false;
  const now = new Date().toISOString();
  try {
    await env.TSBR_DB.prepare(
      `INSERT INTO subscriptions (
        id, business_name, contact_name, email, metro, vertical,
        plan_id, billing_interval, status, billing_status, branches,
        custom_monthly_rate, tenant_namespace, portal_token,
        custom_grants_json, custom_revokes_json, notes, created_at, updated_at
      ) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,?18,?19)
      ON CONFLICT(id) DO UPDATE SET
        business_name=excluded.business_name,
        contact_name=excluded.contact_name,
        email=excluded.email,
        metro=excluded.metro,
        vertical=excluded.vertical,
        plan_id=excluded.plan_id,
        billing_interval=excluded.billing_interval,
        status=excluded.status,
        billing_status=excluded.billing_status,
        branches=excluded.branches,
        custom_monthly_rate=excluded.custom_monthly_rate,
        tenant_namespace=excluded.tenant_namespace,
        portal_token=excluded.portal_token,
        custom_grants_json=excluded.custom_grants_json,
        custom_revokes_json=excluded.custom_revokes_json,
        notes=excluded.notes,
        updated_at=excluded.updated_at`
    )
      .bind(
        String(sub.id),
        String(sub.businessName || ""),
        String(sub.contactName || ""),
        String(sub.email || ""),
        String(sub.metro || "Houston"),
        String(sub.vertical || "Commercial B2B"),
        String(sub.planId || "starter-audit"),
        String(sub.billingInterval || "monthly"),
        String(sub.status || "active"),
        String(sub.billingStatus || "pending-payment"),
        Math.max(1, Number(sub.branches || 1)),
        Number(sub.customMonthlyRate || 0),
        String(sub.tenantNamespace || "tenant-client"),
        String(sub.portalToken || ""),
        JSON.stringify(Array.isArray(sub.customGrants) ? sub.customGrants : []),
        JSON.stringify(Array.isArray(sub.customRevokes) ? sub.customRevokes : []),
        String(sub.adminNotes || sub.notes || ""),
        String(sub.createdAt || now),
        String(sub.updatedAt || now)
      )
      .run();
    return true;
  } catch (err) {
    console.error("D1 dbUpsertSubscription error:", err);
    return false;
  }
}

export async function dbUpdateSubscriptionBillingStatus(env, subscriptionId, billingStatus, statusOverride = null) {
  if (!hasD1(env) || !subscriptionId) return false;
  const now = new Date().toISOString();
  try {
    const stmt = statusOverride
      ? env.TSBR_DB.prepare(
          "UPDATE subscriptions SET billing_status = ?1, status = ?2, updated_at = ?3 WHERE id = ?4"
        ).bind(String(billingStatus), String(statusOverride), now, String(subscriptionId))
      : env.TSBR_DB.prepare(
          "UPDATE subscriptions SET billing_status = ?1, updated_at = ?2 WHERE id = ?3"
        ).bind(String(billingStatus), now, String(subscriptionId));
    const res = await stmt.run();
    return Boolean(res && (res.success !== false));
  } catch (err) {
    console.error("D1 dbUpdateSubscriptionBillingStatus error:", err);
    return false;
  }
}

/* ===========================
 * 2. INVOICES (ACID)
 * =========================== */

function rowToInvoice(r) {
  if (!r) return null;
  const amountDollars = Number(r.amount_dollars || 0);
  const setupFee = Number(r.setup_fee || 0);
  const discount = Number(r.discount || 0);
  const basePlan = Math.max(0, amountDollars - setupFee + discount);
  const lineItems = [
    {
      description: `${r.plan_name || r.plan_id} — ${r.metro || "Texas"}`,
      quantity: 1,
      unitPrice: basePlan,
      total: basePlan,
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
  const sessVal = String(r.stripe_session_id || "");
  return {
    id: r.id,
    subscriptionId: r.subscription_id || "",
    businessName: r.business_name,
    contactName: "Client Billing",
    email: r.email || "",
    metro: r.metro || "Texas",
    planId: r.plan_id,
    planName: r.plan_name || r.plan_id,
    billingInterval: r.billing_interval || "monthly",
    amountDollars,
    amountCents: Number(r.amount_cents || Math.round(amountDollars * 100)),
    setupFee,
    discount,
    currency: "USD",
    status: r.status || "open",
    dueDate: r.due_date || "",
    paidAt: r.paid_at || null,
    paymentMethod: r.payment_method || "",
    stripeSessionId: sessVal.startsWith("http") ? "" : sessVal,
    stripeCheckoutUrl: sessVal.startsWith("http") ? sessVal : "",
    stripePaymentIntent: r.stripe_payment_intent || "",
    receiptId: r.receipt_id || "",
    lineItems,
    notes: r.notes || "",
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    source: "tsbr-d1",
  };
}

export async function dbListInvoices(env) {
  if (!hasD1(env)) return null;
  try {
    const res = await env.TSBR_DB.prepare("SELECT * FROM invoices ORDER BY created_at DESC").all();
    return ((res && res.results) || []).map(rowToInvoice);
  } catch (err) {
    console.error("D1 dbListInvoices error:", err);
    return null;
  }
}

export async function dbGetInvoiceById(env, id) {
  if (!hasD1(env) || !id) return null;
  try {
    const row = await env.TSBR_DB.prepare("SELECT * FROM invoices WHERE id = ?1 LIMIT 1")
      .bind(String(id))
      .first();
    return rowToInvoice(row);
  } catch (err) {
    console.error("D1 dbGetInvoiceById error:", err);
    return null;
  }
}

export async function dbUpsertInvoice(env, inv) {
  if (!hasD1(env) || !inv || !inv.id) return false;
  const now = new Date().toISOString();
  try {
    await env.TSBR_DB.prepare(
      `INSERT INTO invoices (
        id, subscription_id, business_name, email, metro, plan_id, plan_name,
        billing_interval, amount_dollars, amount_cents, setup_fee, discount,
        status, payment_method, stripe_session_id, stripe_payment_intent,
        receipt_id, due_date, paid_at, notes, created_at, updated_at
      ) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,?18,?19,?20,?21,?22)
      ON CONFLICT(id) DO UPDATE SET
        subscription_id=excluded.subscription_id,
        business_name=excluded.business_name,
        email=excluded.email,
        metro=excluded.metro,
        plan_id=excluded.plan_id,
        plan_name=excluded.plan_name,
        billing_interval=excluded.billing_interval,
        amount_dollars=excluded.amount_dollars,
        amount_cents=excluded.amount_cents,
        setup_fee=excluded.setup_fee,
        discount=excluded.discount,
        status=excluded.status,
        payment_method=excluded.payment_method,
        stripe_session_id=excluded.stripe_session_id,
        stripe_payment_intent=excluded.stripe_payment_intent,
        receipt_id=excluded.receipt_id,
        due_date=excluded.due_date,
        paid_at=excluded.paid_at,
        notes=excluded.notes,
        updated_at=excluded.updated_at`
    )
      .bind(
        String(inv.id),
        String(inv.subscriptionId || ""),
        String(inv.businessName || ""),
        String(inv.email || ""),
        String(inv.metro || "Texas"),
        String(inv.planId || ""),
        String(inv.planName || ""),
        String(inv.billingInterval || "monthly"),
        Number(inv.amountDollars || 0),
        Number(inv.amountCents || Math.round(Number(inv.amountDollars || 0) * 100)),
        Number(inv.setupFee || 0),
        Number(inv.discount || 0),
        String(inv.status || "open"),
        String(inv.paymentMethod || ""),
        String(inv.stripeSessionId || inv.stripeCheckoutUrl || ""),
        String(inv.stripePaymentIntent || ""),
        String(inv.receiptId || ""),
        String(inv.dueDate || ""),
        String(inv.paidAt || ""),
        String(inv.notes || ""),
        String(inv.createdAt || now),
        String(inv.updatedAt || now)
      )
      .run();
    return true;
  } catch (err) {
    console.error("D1 dbUpsertInvoice error:", err);
    return false;
  }
}

/* ===========================
 * 3. WEBHOOKS (ACID)
 * =========================== */

export async function dbListWebhooks(env) {
  if (!hasD1(env)) return null;
  try {
    const res = await env.TSBR_DB.prepare(
      "SELECT * FROM webhooks WHERE status != 'deleted' ORDER BY created_at DESC"
    ).all();
    return ((res && res.results) || []).map((r) => ({
      id: r.id,
      name: r.name,
      provider: r.provider || "custom",
      targetUrl: r.target_url || "",
      events: safeJsonParse(r.events_json, []),
      secretPreview: r.signing_secret_hash || "whsec_tsbr_••••",
      status: r.status || "active",
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      lastDeliveryStatus: r.status === "active" ? "registered" : r.status,
      source: "tsbr-d1",
    }));
  } catch (err) {
    console.error("D1 dbListWebhooks error:", err);
    return null;
  }
}

export async function dbUpsertWebhook(env, wh) {
  if (!hasD1(env) || !wh || !wh.id) return false;
  const now = new Date().toISOString();
  try {
    await env.TSBR_DB.prepare(
      `INSERT INTO webhooks (
        id, name, provider, target_url, events_json, signing_secret_hash, status, created_at, updated_at
      ) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9)
      ON CONFLICT(id) DO UPDATE SET
        name=excluded.name,
        provider=excluded.provider,
        target_url=excluded.target_url,
        events_json=excluded.events_json,
        signing_secret_hash=excluded.signing_secret_hash,
        status=excluded.status,
        updated_at=excluded.updated_at`
    )
      .bind(
        String(wh.id),
        String(wh.name || wh.id),
        String(wh.provider || "custom"),
        String(wh.targetUrl || ""),
        JSON.stringify(Array.isArray(wh.events) ? wh.events : []),
        String(wh.secretPreview || wh.signingSecretHash || ""),
        String(wh.status || "active"),
        String(wh.createdAt || now),
        String(wh.updatedAt || now)
      )
      .run();
    return true;
  } catch (err) {
    console.error("D1 dbUpsertWebhook error:", err);
    return false;
  }
}

/* ===========================
 * 4. SOCIAL CONNECTIONS (ACID)
 * =========================== */

export async function dbListSocialConnections(env) {
  if (!hasD1(env)) return null;
  try {
    const res = await env.TSBR_DB.prepare("SELECT * FROM social_connections").all();
    return ((res && res.results) || []).map((r) => ({
      id: r.channel_id,
      name: r.name,
      category: r.category,
      connected: Boolean(r.connected),
      connectionMode: r.connection_mode || "unconnected",
      handleOrUrl: r.handle_or_url || "",
      accountId: r.account_id || "",
      webhookUrl: r.webhook_url || "",
      tokenPreview: r.token_masked || "",
      updatedAt: r.updated_at || null,
      source: "tsbr-d1",
    }));
  } catch (err) {
    console.error("D1 dbListSocialConnections error:", err);
    return null;
  }
}

export async function dbUpsertSocialConnection(env, rec) {
  if (!hasD1(env) || !rec || !rec.id) return false;
  const now = new Date().toISOString();
  try {
    await env.TSBR_DB.prepare(
      `INSERT INTO social_connections (
        channel_id, name, category, connected, connection_mode,
        handle_or_url, account_id, webhook_url, token_masked, updated_at
      ) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10)
      ON CONFLICT(channel_id) DO UPDATE SET
        name=excluded.name,
        category=excluded.category,
        connected=excluded.connected,
        connection_mode=excluded.connection_mode,
        handle_or_url=excluded.handle_or_url,
        account_id=excluded.account_id,
        webhook_url=excluded.webhook_url,
        token_masked=excluded.token_masked,
        updated_at=excluded.updated_at`
    )
      .bind(
        String(rec.id),
        String(rec.name || rec.id),
        String(rec.category || ""),
        rec.connected ? 1 : 0,
        String(rec.connectionMode || "unconnected"),
        String(rec.handleOrUrl || ""),
        String(rec.accountId || ""),
        String(rec.webhookUrl || ""),
        String(rec.tokenPreview || ""),
        String(rec.updatedAt || now)
      )
      .run();
    return true;
  } catch (err) {
    console.error("D1 dbUpsertSocialConnection error:", err);
    return false;
  }
}

/* ===========================
 * 5. AUDIT LOGS (OBSERVABILITY)
 * =========================== */

export async function recordAuditLog(env, entry = {}) {
  if (!hasD1(env)) return false;
  const now = new Date().toISOString();
  const id = String(entry.id || `aud_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
  try {
    await env.TSBR_DB.prepare(
      `INSERT INTO audit_logs (
        id, event_type, actor_role, actor_id, target_type, target_id,
        status, http_status, latency_ms, summary, meta_json, created_at
      ) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12)`
    )
      .bind(
        id,
        String(entry.eventType || "system.event"),
        String(entry.actorRole || "system"),
        String(entry.actorId || ""),
        String(entry.targetType || ""),
        String(entry.targetId || ""),
        String(entry.status || "ok"),
        Number(entry.httpStatus || 200),
        Number(entry.latencyMs || 0),
        String(entry.summary || "").slice(0, 500),
        JSON.stringify(entry.meta || {}),
        String(entry.createdAt || now)
      )
      .run();
    return true;
  } catch (err) {
    console.error("D1 recordAuditLog error:", err);
    return false;
  }
}

export async function dbListAuditLogs(env, { eventType = "", limit = 50 } = {}) {
  if (!hasD1(env)) return null;
  const lim = Math.min(200, Math.max(1, Number(limit || 50)));
  try {
    const stmt = eventType
      ? env.TSBR_DB.prepare(
          "SELECT * FROM audit_logs WHERE event_type = ?1 ORDER BY created_at DESC LIMIT ?2"
        ).bind(String(eventType), lim)
      : env.TSBR_DB.prepare("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ?1").bind(lim);
    const res = await stmt.all();
    return ((res && res.results) || []).map((r) => ({
      id: r.id,
      eventType: r.event_type,
      actorRole: r.actor_role,
      actorId: r.actor_id,
      targetType: r.target_type,
      targetId: r.target_id,
      status: r.status,
      httpStatus: Number(r.http_status || 200),
      latencyMs: Number(r.latency_ms || 0),
      summary: r.summary || "",
      meta: safeJsonParse(r.meta_json, {}),
      createdAt: r.created_at,
    }));
  } catch (err) {
    console.error("D1 dbListAuditLogs error:", err);
    return null;
  }
}

/* ===========================
 * 6. D1 SLIDING-WINDOW RATE LIMITER
 * =========================== */

export async function checkRateLimit(env, bucketKey, maxHits = 20, windowSec = 300) {
  if (!hasD1(env)) {
    return { allowed: true, remaining: maxHits, retryAfterSec: 0, enforced: false };
  }
  const nowSec = Math.floor(Date.now() / 1000);
  const key = String(bucketKey || "global").slice(0, 120);
  try {
    const existing = await env.TSBR_DB.prepare(
      "SELECT hits, window_start FROM rate_limits WHERE bucket_key = ?1 LIMIT 1"
    )
      .bind(key)
      .first();

    if (!existing || nowSec - Number(existing.window_start || 0) >= windowSec) {
      await env.TSBR_DB.prepare(
        `INSERT INTO rate_limits (bucket_key, hits, window_start) VALUES (?1, 1, ?2)
         ON CONFLICT(bucket_key) DO UPDATE SET hits = 1, window_start = excluded.window_start`
      )
        .bind(key, nowSec)
        .run();
      return { allowed: true, remaining: Math.max(0, maxHits - 1), retryAfterSec: 0, enforced: true };
    }

    const nextHits = Number(existing.hits || 0) + 1;
    const retryAfterSec = Math.max(1, windowSec - (nowSec - Number(existing.window_start || nowSec)));
    if (nextHits > maxHits) {
      return { allowed: false, remaining: 0, retryAfterSec, enforced: true };
    }

    await env.TSBR_DB.prepare("UPDATE rate_limits SET hits = ?1 WHERE bucket_key = ?2")
      .bind(nextHits, key)
      .run();
    return { allowed: true, remaining: Math.max(0, maxHits - nextHits), retryAfterSec: 0, enforced: true };
  } catch (err) {
    console.error("D1 checkRateLimit error:", err);
    return { allowed: true, remaining: maxHits, retryAfterSec: 0, enforced: false };
  }
}

export function extractClientIp(request) {
  if (!request || !request.headers) return "unknown";
  return (
    String(request.headers.get("CF-Connecting-IP") || "").trim() ||
    String(request.headers.get("X-Forwarded-For") || "").split(",")[0].trim() ||
    "unknown"
  );
}
