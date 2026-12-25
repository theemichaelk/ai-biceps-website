# TSBR Growth OS Enterprise v3 — P0 + P1 + P2 Architecture Upgrade Spec

**Date:** 2026-12-17  
**Status:** Approved (`yes to all` — P0 + P1 + P2)  
**Scope:** Strictly inside `TSBRENTERPRISES LOCAL-website`

## 1. P0 — Relational ACID Storage (Cloudflare D1), Signed HttpOnly JWT Auth, Origin-Restricted CORS, Rate Limiting & Stripe Webhooks
- **Cloudflare D1 (`TSBR_DB` / `tsbr-growth-os-db`):** Canonical SQLite tables (`subscriptions`, `invoices`, `webhooks`, `social_connections`, `audit_logs`, `rate_limits`) via `functions/api/saas/_db.js` with transparent Vector Brain mirror/fallback when `TSBR_DB` is absent in unit tests.
- **Signed HttpOnly JWT Sessions (`HMAC-SHA256` WebCrypto):** `POST /api/saas/auth-login` issues an `HttpOnly; Secure; SameSite=Strict` session cookie (`tsbr_session`) carrying `{ role, sub, email, iat, exp }` AND keeps `X-TSBR-Access-Code` / `Authorization: Bearer` header compatibility for CLI & automation callers; `POST /api/saas/auth-logout` clears the cookie cleanly.
- **Origin-Restricted CORS:** Authenticated `/api/saas/*` endpoints reflect allowed origins (`https://tsbrenterprises.com`, `https://www.tsbrenterprises.com`, `https://tsbr-enterprises.pages.dev`, `http://localhost:8080`, `http://127.0.0.1:8080`, plus `*.tsbr-enterprises.pages.dev` preview URLs) with `Access-Control-Allow-Credentials: true` instead of wildcard `*`.
- **D1-Backed Rate Limiter:** Protects `/api/saas/auth-login` (brute-force shield) and `/api/ask` (abuse shield) with clean `429 Too Many Requests` + `Retry-After` responses.
- **Signed Stripe Webhook (`/api/stripe-webhook`):** Verifies `Stripe-Signature` (`t=...,v1=...` HMAC-SHA256 + 5-min replay window) and settles invoices / activates subscriptions atomically on `checkout.session.completed`, `payment_intent.succeeded`, and `invoice.payment_failed`.
- **Unified SSRF Guard:** Eliminates duplicated URL validators across `maps-intel.js`, `social-connect.js`, `webhooks.js`, and `_llm_router.js` by routing all outbound URL checks through `isSafeExternalUrl` / `safeFetchExternal` in `_auth.js`.

## 2. P1 — Frontend Modularization & Strict CSP Readiness
- **ES Module Split (`app/modules/`):** Extracts cohesive feature modules (`app/modules/doc-intel.js`, `app/modules/maps-intel.js`, `app/modules/audit-log.js`, `app/modules/cli-hub.js`) out of the monolithic `app/app.js`, keeping zero external bundlers required (native browser ES modules / clean namespace wiring).
- **Eliminate Inline Styles & Add CSP:** Replaces inline `style="..."` attributes in `app/admin.html` with reusable semantic classes in `app/app.css` and adds a clean `Content-Security-Policy` header in `_headers`.

## 3. P2 — Live Audit & Delivery Log UI + Full-Stack Wrangler E2E
- **Audit & Delivery Log API (`GET/POST /api/saas/audit-logs`):** Queries live D1 `audit_logs` (auth logins, webhook deliveries, Stripe events, billing updates, doc parses, and webhook replay action).
- **Admin UI Tab/Drawer (`Audit & Logs`):** Real-time filterable observability table in `/app/admin` showing event type, actor, status badge, latency, timestamp, and 1-click refresh/export.
- **Full-Stack Wrangler Pages Dev E2E Runner (`scripts/test-fullstack-e2e.ps1`):** Runs Playwright directly against live local Cloudflare Pages Functions (`npx wrangler pages dev`) so browser-to-API serialization is tested end-to-end.
