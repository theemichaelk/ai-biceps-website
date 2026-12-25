# TSBR Enterprises — Workspace Governance & Architecture (`GEMINI.md`)

## Scope & Architecture
- **Project:** The Stone Builders Rejected (**TSBR Enterprises**) — Texas B2B Local SEO, Google Business Profile & AI Search Agency + **TSBR Growth OS SaaS** (`/app`), founded by Mike Kaswatuka in Arlington, TX.
- **Working Folder:** Keep all edits strictly inside `TSBRENTERPRISES LOCAL-website`.
- **Site Generator:** `_build.py` (reads `_content.py`, `_content_extra.py`, `_config.py`) generates all 33 marketing/blog HTML pages, `sitemap.xml`, `robots.txt`, and `README.md`. Never hand-edit generated HTML without updating `_build.py` / `_content.py`.
- **Theme:** TSBR Obsidian Architectural Kinetic Morph Theme (`#040406` pitch obsidian, `#e11d2e` TSBR crimson, `#ffffff` high-contrast foreground, `Manrope` / `Urbanist` / `Inter`, self-contained GPU kinetic morphing blobs + harmonic spline canvas + 3-state hero particle vortex, official TSBR circular emblem favicons in `assets/icons/`).
- **SaaS Portal (`app/`):** `admin.html` (Executive Collapsible-Sidebar Admin & Client Portal Login + Live Analytics Overview + Subscriptions + Billing + Active Services + **AI Creative Studio & Provider Vault** + Embedded `/app/` + **Antigravity CLI & Automations Hub**), `index.html`, `audit.html`, `planner.html`, `teams.html`, `debugger.html`, `billing.html`, `app.css`, `app.js`.
- **Serverless Layer (`functions/api/`):**
  - Public Endpoints: `search.js`, `ask.js` (**Ask US** grounded advisor), `subscribe.js`, `signup-subscription.js`, `billing-checkout.js`, `openapi.json.js` (OpenAPI 3.1.0 spec).
  - Authenticated SaaS Endpoints (`functions/api/saas/`): `_auth.js`, `_catalog.js`, `_gemini.js` (tiered router with OpenRouter failover), `_llm_router.js` (Universal Multimodal Router: Antigravity CLI Primary Text Bridge + Google Gemini Arsenal + OpenRouter + fal.ai + BYOK session headers), `_agents_manifest.js`, `auth-login.js`, `cli-exec.js` (Unified 19-Command CLI Runner & 8 Live Catalogs), `subscriptions.js`, `billing.js`, `service-execute.js`, `ai-providers.js` (Live Provider Vault & Ping), `studio.js` (Notebook Infographic Maker, Notebook Audio Overview TTS WAV, Nano Banana / fal.ai Image, Google Flow Video, Gemini 4 Deep Brief), `social-connect.js` (16-Platform Social Connect & Multi-Channel Publisher), `maps-intel.js` (TSBR Map Pack Harvester, 7×7 Texas Geo-Grid Planner, B2B Lead Scorer & Spam Defense), `doc-intel.js` (TSBR Document Intelligence & OCR Engine: PDF/Image-to-Markdown, Precision OCR & Texas B2B NAP Extractor), `webhooks.js` (HMAC-SHA256 outbound & inbound automation triggers), `integrations.js`, `audit-run.js`, `plan-generate.js`, `debug-trace.js`, `worker-dispatch.js`, `verify-deliverable.js`, `team-run.js`, `cannibalization-scan.js`, `content-audit.js`, `knowledge-search.js`.
- **CLI & Automation Blueprints (`cli/`, `integrations/`, `.agents/`):** `cli/tsbr.mjs`, `cli/tsbr-agy-cli.mjs` (Primary Headless Antigravity CLI `agy` Text Engine), `cli/tsbr-agy-bridge.mjs` (Authenticated Local HTTP Bridge), `scripts/tsbr.ps1`, `scripts/tsbr-agy-bridge.ps1`, `integrations/n8n-tsbr-workflow.json`, `integrations/cli-agent-configs.json`, plus public discovery manifests (`llms.txt`, `llms-full.txt`, `.well-known/ai-plugin.json`).
- **TSBR Multi-Agent Plugins:** Canonical single-responsibility domain plugins live in `plugins/tsbr-*/` (compiled via `python scripts/compile-agents.py --upsert` into `_agents_manifest.js` and the TSBR Vector Brain `agent-personas` namespace).

## TSBR Engineering Workflow (Mandatory)
1. **Before non-trivial changes:** Run structured discovery and save approved design specs to `docs/superpowers/specs/YYYY-MM-DD-<topic>-design.md`.
2. **Before writing code:** Break the spec into atomic tasks in `docs/superpowers/plans/YYYY-MM-DD-<topic>-plan.md`.
3. **Strict TDD:** Every new endpoint in `functions/api/` or `functions/api/saas/` gets tests in `tests/api/` first.
4. **Debugging:** Any build, deploy, API, or Playwright failure uses 4-phase root-cause analysis.
5. **Verification-Before-Completion:** Run `.\scripts\run-all-tests.ps1` before claiming any task complete or deploying to Cloudflare Pages.

## Project-Local Skills (`.agents/skills/`)
- `tsbr-knowledge-sync` — Sync public pages, private SOPs, agent personas, and specs/plans to the TSBR Vector Brain.
- `tsbr-site-builder` — Safe `_build.py` / `_content.py` / `css/site.css` / `js/site.js` edits, favicon/theme compliance, and version bumps.
- `tsbr-cf-deploy-gate` — Test-gated, staged Cloudflare Pages deployment with live HTTP, Admin/Billing API, and 404 security probes.
- `tsbr-seo-content-silo` — Author new Texas metro pages or pillar blogs with JSON-LD & AEO structure.
- `tsbr-saas-feature` — End-to-end TDD workflow for TSBR Growth OS `/app` & `/api/saas/*` features, subscription gating, and tenant isolation.
- `tsbr-ui-ux-pro-max` — Comprehensive UI/UX design intelligence, WCAG 2.2 AA accessibility, dark-mode contrast, typography, touch ergonomics, and 7-phase Playwright design review (includes local offline Python search catalogs in `.agents/skills/tsbr-ui-ux-pro-max/`).
- `tsbr-maps-harvester` — Plan 7×7 Texas Map Pack geo-grid harvests, ingest CSV/JSON GBP datasets, score B2B commercial leads, flag competitor Map Pack spam, and sync snapshots to the TSBR Vector Brain.
- `tsbr-antigravity-cli-engine` — Official Google Antigravity CLI (`agy`) headless primary text engine (`agy -p "<prompt>" --output-format json --disable-slash-commands`), authenticated local bridge, multimodal/API failover, and 19-command CLI-native workflow execution (`cli/tsbr.mjs` + `/api/saas/cli-exec`).
- `tsbr-doc-intelligence` — Parse PDFs, proposals, screenshots, storefront signage, and GBP verification packets into structured Markdown, tables, OCR text, and verified Texas B2B NAP entities synced to the TSBR Vector Brain.

## TSBR Vector Brain Architecture (`tsbr-knowledge`)
- **Model:** `llama-text-embed-v2` (1024-dim cosine).
- **Namespaces (Strict Separation):**
  1. `public-site` — Public TSBR pages, services, 10 Texas metros, blogs, FAQs. Queried by public `/api/search` & `/api/ask`.
  2. `internal-sops` — Private Markdown playbooks from `knowledge/*.md`. Used by authenticated `/api/saas/*` endpoints ONLY. **NEVER** query from public `/api/search` or `/api/ask`.
  3. `agent-personas` — Compiled TSBR specialist personas from `plugins/`.
  4. `project-memory` — Architecture specs and plans indexed via `python scripts/sync-knowledge.py --sync-memory`.
  5. `agency-subscriptions` — Live client subscriptions, plan tiers, custom feature overrides, and portal tokens (`TSBR-CL-*`).
  6. `agency-billing` — Live client invoices (`INV-TSBR-*`), payment receipts (`RCPT-*`), and Stripe Checkout metadata.
  7. `agency-webhooks` — Registered HMAC-SHA256 outbound automation webhooks (n8n, Zapier, Make, Slack, CRM).
  8. `agency-social` — 16-platform social connections & bridge configs.
  9. `agency-maps-intel` — Harvested Texas Map Pack benchmarks, B2B lead scores, and competitor spam flags.
  10. `agency-docs-intel` — Parsed client/competitor PDFs, structured Markdown tables, OCR extracts, and GBP NAP verification packets.
  11. `tenant-<clientId>` — Isolated per-client audit specs, service deliverables, parsed documents, and 90-day sprint snapshots.

## Security Rules (Mandatory)
1. **NEVER** commit `.env` or embed API secrets (`STRIPE_SECRET_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY`, `FAL_KEY`, Vector Brain keys, or `TSBR_SAAS_ACCESS_CODE`) into HTML, CSS, `js/site.js`, `app/app.js`, or public `.md` files.
2. Keep `.env`, `knowledge/`, `plugins/`, `.agents/`, `.gemini/`, `docs/`, `tests/`, `cli/`, `integrations/`, `GEMINI.md`, `AGENTS.md`, and `scripts/` excluded in `deploy.config.json`.
3. Always deploy via `.\scripts\setup-production.ps1` (staged build excluding private directories), never raw `wrangler pages deploy .`.
4. Enforce SSRF private-IP blocking in every outbound URL fetcher (`verify-deliverable.js`, `content-audit.js`, `webhooks.js`, `studio.js`), white-label brand checks, and UTF-8 mojibake checks in `tests/security/`.
