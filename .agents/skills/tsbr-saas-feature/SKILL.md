---
name: tsbr-saas-feature
description: Use when designing, building, or modifying TSBR Growth OS SaaS pages under app/ or Cloudflare Pages Functions under functions/api/saas/, enforcing TSBR spec-plan-TDD-verify discipline, subscription gating, and tenant isolation.
---

# TSBR Growth OS SaaS Feature Skill

## When to Use
Invoke whenever adding or modifying any file in `app/` or `functions/api/saas/` (or public signup/billing handlers `functions/api/signup-subscription.js`, `functions/api/billing-checkout.js`).

## TSBR Disciplined Pipeline
1. **Spec:** Update or add a design spec in `docs/superpowers/specs/`.
2. **Plan:** Break the feature into atomic tasks in `docs/superpowers/plans/`.
3. **TDD First:** Add failing tests to `tests/api/saas-api.test.mjs`, `tests/api/agents-orchestration.test.mjs`, `tests/api/subscriptions-services.test.mjs`, or `tests/api/integrations-cli.test.mjs` covering happy path, auth rejection (`401`), subscription gating (`403`), validation/SSRF (`400`), and namespace isolation before writing production code.
4. **Auth, Entitlements & Namespace Isolation:**
   - Every `/api/saas/*` handler must call `requireSaasAuth(request, env)` from `functions/api/saas/_auth.js` (except `auth-login.js` which validates credentials directly).
   - Map every new SaaS module/service in `functions/api/saas/_catalog.js` so tier gating (`starter-audit`, `local-velocity`, `multi-metro-growth`, `enterprise-texas`) stays authoritative.
   - Persist tenant records strictly to `tenant-<sanitizedSlug>` and agency runtime collections to `agency-subscriptions`, `agency-billing`, `agency-maps-intel`, `agency-docs-intel`, `agency-social`, or `agency-webhooks`. Never write to `public-site` or `internal-sops` at runtime.
5. **Resilient AI Synthesis:** Use `functions/api/saas/_llm_router.js` (Antigravity CLI primary text bridge → Direct Gemini Arsenal → OpenRouter → fal.ai + BYOK headers) or `_gemini.js` with deterministic structured fallback if providers are rate-limited or unavailable.
6. **Verify:** Run `.\scripts\run-all-tests.ps1 -IncludePlaywright` and confirm `0px` mobile (`390px`) + desktop (`1440px`) overflow before completing.
