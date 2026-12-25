# Design Spec — TSBR Map Pack Harvester & GBP Intelligence Engine

- **Date**: 2026-12-12
- **Status**: Approved
- **Scope**: `TSBRENTERPRISES LOCAL-website` (Skill, SOP, Edge API, Vector Brain, Admin Dashboard, MCP, OpenAPI, Webhooks, CLI, Local Docker Worker Helper)

## 1. Problem & Goal
TSBR Growth OS delivers 15-Point Texas Local SEO Audits, 90-Day Map Pack Velocity Plans, Competitor Map Pack Spam Defense, and B2B Lead Generation. Previously, competitor benchmarks and prospect lists had to be entered manually. Integrating a hybrid Google Maps & GBP harvesting workflow enables real Texas corridor market extraction, deterministic B2B prospect scoring, spam detection, and persistent market intelligence inside the TSBR Vector Brain.

## 2. Hybrid Architecture (Cloudflare Edge + Optional Worker Bridge)
Cloudflare Pages Functions run in V8 isolates without Go/Chromium runtimes. Therefore:
1. **Zero-Server Edge Engine (`functions/api/saas/maps-intel.js`)**: Works immediately in production for `grid-plan` (7×7 Texas corridor bounding-box & query generation), `ingest` (CSV/JSON parsing, Place ID/CID/Phone deduplication, 0–100 B2B Opportunity Scoring, Competitor Spam Detection, Vector Brain persistence into `agency-maps-intel` / `tenant-<slug>`), and `analyze-gaps` (Gemini/OpenRouter Top-3 competitor teardown).
2. **Optional Remote / Local Worker Bridge**: When `TSBR_MAPS_HARVESTER_URL` is configured (local Docker worker via `scripts/tsbr-maps-worker.ps1` or self-hosted VPS worker exposing `/api/v1/jobs`), `start-job` and `job-status` securely dispatch and poll live crawls with SSRF validation.

## 3. Data Sovereignty & Security Boundaries
- 100% TSBR white-labeled across UI, docs, skills, SOPs, and APIs (zero third-party branding, zero sponsor links, zero external GitHub runtime links).
- Strict SSRF private-IP / metadata blocking on any remote worker URL override; all endpoints protected by `requireSaasAuth`.
- Dedicated Vector Brain namespace `agency-maps-intel` whitelisted in `_auth.js` and `knowledge-search.js` (never exposed to public `/api/search` or `/api/ask`).

## 4. Verification Criteria
- TDD contract tests in `tests/api/integrations-mcp.test.mjs` covering `grid-plan`, CSV/JSON `ingest`, deduplication, B2B lead scoring, spam detection, SSRF guard, and MCP `tsbr_maps_intel`.
- Playwright E2E test in `tests/e2e/playwright-audit.mjs` verifying the Admin **Map Pack Harvester** tab (`#tab-maps-intel`), grid generation, CSV/JSON ingest, lead table filtering, and 0 console/page errors.
- Full 7-gate `setup-production.ps1` deploy and live `ops-doctor.ps1` health check.
