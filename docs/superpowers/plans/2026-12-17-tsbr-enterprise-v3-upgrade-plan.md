# TSBR Growth OS Enterprise v3 Implementation Plan

- **Spec:** `docs/superpowers/specs/2026-12-17-tsbr-enterprise-v3-upgrade-design.md`
- **Database:** Live Cloudflare D1 `tsbr-growth-os-db` (`24a7e9f6-738e-44de-b807-3752ca98861b`), binding `TSBR_DB`

## Execution Order
1. **D1 Schema & Binding:** Apply `db/schema.sql` to `tsbr-growth-os-db`, bind `TSBR_DB` in `wrangler.toml`, exclude `db` and `wrangler.toml` from `deploy.config.json`.
2. **ACID Repository (`functions/api/saas/_db.js`):** Implement CRUD + `recordAuditLog` + `dbListAuditLogs` + `checkRateLimit`; wire `subscriptions.js`, `billing.js`, `billing-checkout.js`, `signup-subscription.js`, `webhooks.js`, and `social-connect.js` to write/read D1 first with TSBR Vector Brain semantic mirror.
3. **Signed HttpOnly JWT Sessions, Origin CORS & Rate Limits:** Upgrade `_auth.js` (WebCrypto HMAC-SHA256 JWT cookies, dual cookie+header auth, origin allowlist CORS with credentials), update `auth-login.js`, create `auth-logout.js`, add D1 rate limiting to `auth-login.js` & `ask.js`.
4. **Stripe Webhook & SSRF Unification:** Create `functions/api/stripe-webhook.js` with HMAC-SHA256 signature & replay protection; refactor `maps-intel.js`, `social-connect.js`, `webhooks.js`, and `_llm_router.js` to use `_auth.js` `isSafeExternalUrl` / `safeFetchExternal`.
5. **Frontend Modularization & CSP:** Extract `app/modules/{doc-intel,maps-intel,cli-hub,audit-logs}.js` from `app/app.js`; replace inline styles in `app/admin.html` with `app/app.css` utility classes; add `Content-Security-Policy` to `_headers`.
6. **Audit & Delivery Logs UI + Full-Stack Wrangler E2E:** Create `functions/api/saas/audit-logs.js`, register `logs` CLI command in `cli-exec.js`/`cli/tsbr.mjs`/`openapi.json.js`, add `#tab-audit-logs` to `app/admin.html`, and create `scripts/test-fullstack-e2e.ps1`.
7. **Verification & Live Production Deploy:** Add `tests/api/enterprise-v3.test.mjs`, wire into `scripts/run-all-tests.ps1`, extend `tests/e2e/playwright-audit.mjs` & `scripts/ops-doctor.ps1`, sync TSBR Vector Brain, deploy live, and verify 100% healthy.
