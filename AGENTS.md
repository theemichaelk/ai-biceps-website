# AGENTS.md — TSBR Enterprises & TSBR Growth OS SaaS

Universal workspace instructions for TSBR Enterprises engineering and operations.

## Ground Rules
1. Work strictly inside `TSBRENTERPRISES LOCAL-website`.
2. Follow TSBR disciplined workflow: **Spec (`docs/superpowers/specs/`) → Plan (`docs/superpowers/plans/`) → TDD (`tests/api/`) → Verify (`scripts/run-all-tests.ps1`) → Staged Deploy (`scripts/setup-production.ps1`)**.
3. Never hand-edit generated root/blog HTML without updating `_build.py` or `_content.py`.
4. Never leak secrets (`STRIPE_SECRET_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY`, `FAL_KEY`, `TSBR_AGY_BRIDGE_TOKEN`, Vector Brain keys, `TSBR_SAAS_ACCESS_CODE`) or internal files (`.env`, `knowledge/`, `plugins/`, `docs/`, `tests/`, `cli/`, `integrations/`, `.agents/`, `.gemini/`, `GEMINI.md`, `AGENTS.md`) into public HTML/JS or Cloudflare Pages static assets.
5. Keep strict TSBR Vector Brain namespace isolation:
   - Public search/advisor endpoints (`/api/search`, `/api/ask`): **`public-site` ONLY**
   - Public subscription/billing flows (`/api/signup-subscription`, `/api/billing-checkout`): scoped strictly to creating/settling client records in **`agency-subscriptions`**, **`agency-billing`**, and **`tenant-<slug>`**
   - Authenticated SaaS, CLI Command Runner, Creative Studio, Map Pack Harvester, Document Intelligence & Webhook endpoints (`/api/saas/*`): **`internal-sops` + `agent-personas` + `project-memory` + `agency-subscriptions` + `agency-billing` + `agency-maps-intel` + `agency-docs-intel` + `agency-social` + `agency-webhooks` + `public-site` + `tenant-<id>`**

## Quick Verification Commands
```powershell
python _build.py
python scripts/compile-agents.py --upsert
python scripts/sync-knowledge.py --upsert --sync-memory
.\scripts\tsbr.ps1 health
.\scripts\tsbr.ps1 providers test
.\scripts\tsbr.ps1 agy status
.\scripts\tsbr.ps1 maps grid --metro Houston
.\scripts\ops-doctor.ps1 -IncludePlaywright
.\scripts\setup-production.ps1
```
