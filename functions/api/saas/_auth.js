/**
 * Shared authentication (signed HttpOnly JWT cookies + Access Code headers),
 * tenant namespace isolation, TSBR Vector Brain SOP/tenant helpers,
 * hardened SSRF guards, and origin-restricted CORS/JSON utilities for /api/saas/*.
 */

const PINECONE_API_VERSION = "2025-04";
export const SESSION_COOKIE_NAME = "tsbr_session";

const ALLOWED_EXACT_ORIGINS = new Set([
  "https://tsbrenterprises.com",
  "https://www.tsbrenterprises.com",
  "https://tsbr-enterprises.pages.dev",
  "http://localhost:8080",
  "http://127.0.0.1:8080",
  "http://localhost:8788",
  "http://127.0.0.1:8788",
]);

export function isAllowedCorsOrigin(origin) {
  const o = String(origin || "").trim();
  if (!o) return false;
  if (ALLOWED_EXACT_ORIGINS.has(o)) return true;
  if (/^https:\/\/[a-z0-9-]+\.tsbr-enterprises\.pages\.dev$/i.test(o)) return true;
  return false;
}

function bytesToBase64Url(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToString(b64u) {
  const b64 = String(b64u || "").replace(/-/g, "+").replace(/_/g, "/");
  const pad = b64.length % 4 === 0 ? "" : "=".repeat(4 - (b64.length % 4));
  return atob(b64 + pad);
}

function getSessionSecret(env) {
  const e = env || {};
  return String(
    e.TSBR_SESSION_SECRET ||
      e.TSBR_SAAS_ACCESS_CODE ||
      e.TSBR_WEBHOOK_SECRET ||
      "tsbr-growth-os-ephemeral-dev-key"
  ).trim();
}

async function hmacSha256Base64Url(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return bytesToBase64Url(new Uint8Array(sig));
}

export async function signSessionJwt(payload, env, ttlSeconds = 86400) {
  const nowSec = Math.floor(Date.now() / 1000);
  const headerB64 = bytesToBase64Url(
    new TextEncoder().encode(JSON.stringify({ alg: "HS256", typ: "JWT" }))
  );
  const fullPayload = {
    ...payload,
    iat: nowSec,
    exp: nowSec + Math.max(60, Number(ttlSeconds || 86400)),
  };
  const payloadB64 = bytesToBase64Url(
    new TextEncoder().encode(JSON.stringify(fullPayload))
  );
  const signingInput = `${headerB64}.${payloadB64}`;
  const sigB64 = await hmacSha256Base64Url(getSessionSecret(env), signingInput);
  return `${signingInput}.${sigB64}`;
}

export async function verifySessionJwt(token, env) {
  const raw = String(token || "").trim();
  const parts = raw.split(".");
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  try {
    const expectedSig = await hmacSha256Base64Url(
      getSessionSecret(env),
      `${headerB64}.${payloadB64}`
    );
    if (!safeEqual(sigB64, expectedSig)) return null;
    const payload = JSON.parse(base64UrlToString(payloadB64));
    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload || typeof payload.exp !== "number" || payload.exp <= nowSec) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function parseCookies(request) {
  const out = {};
  const raw = String((request && request.headers && request.headers.get("Cookie")) || "");
  if (!raw) return out;
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

export function buildSessionCookie(token, request, ttlSeconds = 86400) {
  let isHttps = true;
  try {
    isHttps = new URL(request.url).protocol === "https:";
  } catch {
    isHttps = true;
  }
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    `Max-Age=${Math.max(60, Number(ttlSeconds || 86400))}`,
  ];
  if (isHttps) attrs.push("Secure");
  return attrs.join("; ");
}

export function clearSessionCookie(request) {
  let isHttps = true;
  try {
    isHttps = new URL(request.url).protocol === "https:";
  } catch {
    isHttps = true;
  }
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    "Max-Age=0",
  ];
  if (isHttps) attrs.push("Secure");
  return attrs.join("; ");
}

export async function requireSaasAuth(request, env) {
  const expected = String((env && env.TSBR_SAAS_ACCESS_CODE) || "").trim();
  if (!expected) {
    // Allow local unit tests when no access code is configured in mockEnv
    return { ok: true, role: "agency-admin", authMethod: "dev-open" };
  }

  const headerCode = String(request.headers.get("X-TSBR-Access-Code") || "").trim();
  const authHeader = String(request.headers.get("Authorization") || "").trim();
  const bearerCode = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const provided = headerCode || bearerCode;

  if (provided && safeEqual(provided, expected)) {
    return { ok: true, role: "agency-admin", authMethod: "access-code" };
  }

  // Also accept signed HttpOnly session cookie for browser admin sessions
  const cookies = parseCookies(request);
  if (cookies[SESSION_COOKIE_NAME]) {
    const session = await verifySessionJwt(cookies[SESSION_COOKIE_NAME], env);
    if (session && session.role === "agency-admin") {
      return { ok: true, role: "agency-admin", authMethod: "session-cookie", session };
    }
  }

  return {
    ok: false,
    response: cors(
      json(
        {
          ok: false,
          error: "Unauthorized. Enter your TSBR Growth OS Access Code to run agency SaaS workflows.",
        },
        401
      ),
      request
    ),
  };
}

export function toTenantNamespace(businessName) {
  const slug = String(businessName || "client")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 36);
  return `tenant-${slug || "client"}`;
}

export async function queryPineconeNamespace(env, namespace, queryText, topK = 4, filter = null) {
  if (!env || !env.PINECONE_API_KEY || !env.PINECONE_INDEX_HOST) return [];
  const host = String(env.PINECONE_INDEX_HOST)
    .trim()
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "");
  const endpoint = `https://${host}/records/namespaces/${encodeURIComponent(namespace)}/search`;

  const queryObj = {
    inputs: { text: String(queryText || "").slice(0, 500) },
    top_k: topK,
  };
  if (filter && Object.keys(filter).length > 0) {
    queryObj.filter = filter;
  }

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Api-Key": env.PINECONE_API_KEY,
        "Content-Type": "application/json",
        "X-Pinecone-API-Version": PINECONE_API_VERSION,
      },
      body: JSON.stringify({ query: queryObj }),
    });
    if (!res.ok) return [];
    const data = await res.json();
    const hits = (data && data.result && data.result.hits) || [];
    return hits.map((h) => ({
      id: h._id,
      namespace,
      score: typeof h._score === "number" ? Number(h._score.toFixed(4)) : 0,
      title: String((h.fields && h.fields.title) || ""),
      url: String((h.fields && h.fields.url) || ""),
      category: String((h.fields && h.fields.category) || ""),
      playbookId: String((h.fields && h.fields.playbook_id) || ""),
      text: String((h.fields && h.fields.text) || ""),
    }));
  } catch (err) {
    console.error("TSBR Vector Brain SaaS query failed:", err);
    return [];
  }
}

export async function describePineconeStats(env) {
  if (!env || !env.PINECONE_API_KEY || !env.PINECONE_INDEX_HOST) return null;
  const host = String(env.PINECONE_INDEX_HOST)
    .trim()
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "");
  try {
    const res = await fetch(`https://${host}/describe_index_stats`, {
      method: "POST",
      headers: {
        "Api-Key": env.PINECONE_API_KEY,
        "Content-Type": "application/json",
        "X-Pinecone-API-Version": PINECONE_API_VERSION,
      },
      body: "{}",
    });
    if (!res.ok) return null;
    const data = await res.json();
    const nsMap = (data && data.namespaces) || {};
    const namespaces = Object.keys(nsMap)
      .sort()
      .map((name) => ({ name, vectorCount: Number((nsMap[name] && nsMap[name].vectorCount) || 0) }));
    return {
      totalVectorCount: Number(data.totalVectorCount || 0),
      dimension: Number(data.dimension || 1024),
      namespaces,
    };
  } catch (err) {
    console.error("TSBR Vector Brain stats failed:", err);
    return null;
  }
}

export async function upsertPineconeTenantRecord(env, tenantNamespace, record) {
  if (!env || !env.PINECONE_API_KEY || !env.PINECONE_INDEX_HOST) return false;
  const allowedNamespaces = new Set([
    "agency-subscriptions",
    "agency-billing",
    "agency-webhooks",
    "agency-social",
    "agency-maps-intel",
    "agency-docs-intel",
  ]);
  if (
    !tenantNamespace ||
    (!tenantNamespace.startsWith("tenant-") && !allowedNamespaces.has(tenantNamespace))
  ) {
    return false;
  }

  const host = String(env.PINECONE_INDEX_HOST)
    .trim()
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "");
  const endpoint = `https://${host}/records/namespaces/${encodeURIComponent(tenantNamespace)}/upsert`;

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Api-Key": env.PINECONE_API_KEY,
        "Content-Type": "application/x-ndjson",
        "X-Pinecone-API-Version": PINECONE_API_VERSION,
      },
      body: JSON.stringify(record),
    });
    return res.ok;
  } catch (err) {
    console.error("TSBR Vector Brain upsert failed:", err);
    return false;
  }
}

export function safeEqual(a, b) {
  const sa = String(a || "");
  const sb = String(b || "");
  if (sa.length !== sb.length) return false;
  let diff = 0;
  for (let i = 0; i < sa.length; i++) {
    diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Hardened shared SSRF URL validator: blocks private IPv4/IPv6 ranges, IPv4-mapped IPv6,
 * decimal/hex numeric hostnames, cloud metadata hosts, and .local/.internal domains.
 */
export function isSafeExternalUrl(rawUrl, { allowHttp = false, allowLoopback = false } = {}) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || "").trim());
  } catch {
    return { ok: false, error: "Invalid URL format. Provide a full https:// URL." };
  }

  const proto = parsed.protocol.toLowerCase();
  if (proto !== "https:" && !(allowHttp && proto === "http:")) {
    return {
      ok: false,
      error: allowHttp
        ? "Only http:// and https:// URLs are allowed."
        : "Only https:// public URLs are allowed.",
    };
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host) return { ok: false, error: "Hostname is required." };

  const isLoopback = host === "localhost" || host === "127.0.0.1" || host === "::1" || /^127\./.test(host);
  if (isLoopback) {
    if (allowLoopback) return { ok: true, url: parsed.toString() };
    return { ok: false, error: "Blocked loopback host (SSRF protection)." };
  }

  // Block decimal/octal/hex numeric IP obfuscations (e.g., 2130706433, 0x7f000001) & IPv4-mapped IPv6
  if (
    /^\d+$/.test(host) ||
    /^0x[0-9a-f]+$/i.test(host) ||
    /^::ffff:/i.test(host) ||
    host === "0.0.0.0" ||
    host === "::" ||
    host === "metadata" ||
    host === "metadata.google.internal" ||
    host === "169.254.169.254" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    /^10\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host) ||
    /^fe80:/i.test(host) ||
    /^(fc|fd)[0-9a-f]{2}:/i.test(host)
  ) {
    return { ok: false, error: "Blocked private, loopback, or cloud-metadata host (SSRF protection)." };
  }

  return { ok: true, url: parsed.toString() };
}

/**
 * Fetch wrapper that validates EVERY redirect hop (up to 3) against SSRF rules.
 */
export async function safeFetchExternal(rawUrl, init = {}, urlOpts = {}) {
  let current = String(rawUrl || "").trim();
  for (let hop = 0; hop <= 3; hop++) {
    const check = isSafeExternalUrl(current, urlOpts);
    if (!check.ok) throw new Error(check.error);
    const res = await fetch(check.url, { ...init, redirect: "manual" });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) return res;
      current = new URL(loc, check.url).toString();
      continue;
    }
    return res;
  }
  throw new Error("Too many redirects while fetching external URL.");
}

export function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function cors(response, request = null) {
  const headers = new Headers(response.headers);
  const reqOrigin = request && request.headers ? String(request.headers.get("Origin") || "").trim() : "";
  if (reqOrigin && isAllowedCorsOrigin(reqOrigin)) {
    headers.set("Access-Control-Allow-Origin", reqOrigin);
    headers.set("Access-Control-Allow-Credentials", "true");
  } else {
    headers.set("Access-Control-Allow-Origin", "https://tsbrenterprises.com");
  }
  headers.set("Vary", "Origin");
  headers.set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
  headers.set(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, X-TSBR-Access-Code, Accept, X-TSBR-Signature, X-TSBR-Gemini-Key, X-TSBR-OpenRouter-Key, X-TSBR-Fal-Key, X-TSBR-Agy-Bridge-Url, X-TSBR-Agy-Bridge-Token"
  );
  headers.set("Access-Control-Expose-Headers", "X-TSBR-Signature, X-TSBR-Delivery");
  return new Response(response.body, { status: response.status, headers });
}
