---
name: tsbr-cf-deploy-gate
description: Use when deploying TSBR Enterprises or TSBR Growth OS to Cloudflare Pages (tsbr-enterprises.pages.dev), updating Cloudflare Pages secrets, or verifying live production endpoints and security boundaries.
---

# TSBR Cloudflare Deploy Gate Skill

## When to Use
Invoke before ANY Cloudflare Pages deploy or secret update for project `tsbr-enterprises`.

## Mandatory Safety Rules
1. **Never run raw `wrangler pages deploy .`** from the repo root — always use `.\scripts\setup-production.ps1` which stages public assets excluding `.env`, `knowledge/`, `plugins/`, `.agents/`, `.gemini/`, `docs/`, `tests/`, `cli/`, `integrations/`, `GEMINI.md`, `AGENTS.md`, and `scripts/`.
2. **Pre-deploy gate:** Run `.\scripts\run-all-tests.ps1` first. Do not deploy if any test fails.
3. **Post-deploy live verification:** Run `.\scripts\ops-doctor.ps1` and confirm:
   - `GET /`, `/app/`, `/app/admin`, `/app/billing`, `/favicon.ico`, `/llms.txt`, `/.well-known/ai-plugin.json` all return `200`
   - `GET /api/search?q=Houston` returns `200` with `source: "tsbr-vector"`
   - `GET /api/saas/cli-exec` (`19` commands, `8` catalogs), `GET /api/openapi.json`, `GET /api/saas/integrations`, `GET /api/saas/subscriptions`, `GET /api/saas/billing`, `GET /api/saas/social-connect`, `GET /api/saas/maps-intel`, `GET /api/saas/doc-intel` all return `200`
   - `GET /.env`, `/knowledge/gbp-velocity-sop.md`, `/plugins/tsbr-seo-core/agents/seo-keyword-strategist.md`, `/GEMINI.md`, `/AGENTS.md` all return `404` with zero secret leakage.
