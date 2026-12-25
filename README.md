# The Stone Builders Rejected (TSBR Enterprises)

Texas B2B local SEO & Google Business Profile agency website.

### Build
```bash
python _build.py
```
Regenerates all HTML from `_content.py` (rich content), `_content_extra.py` (supplementary blocks), and `_build.py` (templates).

### Preview
```bash
python -m http.server 8080
```
Open http://localhost:8080

### Configuration
Copy `.env.example` to `.env` and fill in values. `_config.py` loads `.env` automatically.

| Variable | Purpose |
|----------|---------|
| `TSBR_FORMSPREE_ENDPOINT` | Formspree form URL (e.g. `https://formspree.io/f/xxxxx`) |
| `FORMSPREE_DEPLOY_KEY` | Formspree CLI deploy key (alternative to pasting endpoint) |
| `TSBR_GA_MEASUREMENT_ID` | Google Analytics 4 ID (e.g. `G-XXXXXXXXXX`) |
| `TSBR_SAAS_ACCESS_CODE` | Agency access code protecting `/api/saas/*` endpoints |
| `STRIPE_SECRET_KEY` | Optional live Stripe secret key for `/api/saas/billing` &amp; `/api/billing-checkout` |

### TSBR Knowledge Brain & Growth OS SaaS
```bash
# Refresh local public fallback index
python scripts/sync-knowledge.py --dry-run

# Sync public-site, internal-sops, project-memory & agent-personas to TSBR Vector Brain
python scripts/compile-agents.py --upsert
python scripts/sync-knowledge.py --upsert --sync-memory

# Test semantic retrieval locally
python scripts/sync-knowledge.py --query "Houston commercial Map Pack" --top-k 3

# Run full Dev/Ops health doctor (local gates + Playwright + live Cloudflare checks)
.\scripts\ops-doctor.ps1 -IncludePlaywright
```
Cloudflare Pages Functions in `functions/api/`:
- `/api/search` — TSBR Semantic Search (`public-site` namespace with `/assets/data/search-index.json` fallback)
- `/api/ask` — Grounded **Ask US** advisor with clickable page citations
- `/api/subscribe` — Audit/newsletter lead capture with automatic case-study & guide matching
- `/api/signup-subscription` — Live self-serve client subscription provisioning (`agency-subscriptions` + `agency-billing` + `tenant-*`)
- `/api/billing-checkout` — Hosted client invoice lookup & live payment checkout (`/app/billing.html`)
- `/api/saas/*` — Authenticated **TSBR Growth OS** endpoints (`auth-login`, `subscriptions`, `billing`, `service-execute`, `audit-run`, `plan-generate`, `worker-dispatch`, `debug-trace`, `verify-deliverable`, `team-run`, `cannibalization-scan`, `content-audit`, `knowledge-search`)

### Formspree setup
```powershell
.\scripts\setup-formspree.ps1 -Endpoint "https://formspree.io/f/YOUR_ID"
# OR with CLI deploy key in .env:
.\scripts\setup-formspree.ps1 -Deploy
```

### Deploy
```powershell
.\scripts\setup-production.ps1            # test-gated staged Cloudflare Pages deploy
.\scripts\deploy.ps1 -Method preview      # local preview on http://localhost:8080
```

### Visual audit
```powershell
.\scripts\ops-doctor.ps1 -IncludePlaywright
```

### Business Info
- **Founder:** Mike Kaswatuka
- **Address:** 518 Brynmawr Ct, Arlington, TX 76014
- **Phone:** (682) 358-3942
- **Email:** hello@tsbrenterprises.com

Rebuilt 2026 — TSBR Obsidian Architectural Kinetic Morph Theme, TSBR Growth OS SaaS, Live Subscriptions & Billing, and full Texas B2B content silo.
