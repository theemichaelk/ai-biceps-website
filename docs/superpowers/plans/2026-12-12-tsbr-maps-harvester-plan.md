# Implementation Plan — TSBR Map Pack Harvester & GBP Intelligence Engine

- **Date**: 2026-12-12
- **Spec**: `docs/superpowers/specs/2026-12-12-tsbr-maps-harvester-design.md`

## Atomic Tasks
1. **Skill, SOP & Docs**: Create `.agents/skills/tsbr-maps-harvester/SKILL.md` and `knowledge/maps-harvester-lead-intel-sop.md`; update `GEMINI.md`, `AGENTS.md`, `llms.txt`, `llms-full.txt`, `.env.example`, and `integrations/README.md`.
2. **Vector Brain & Auth Namespace**: Whitelist `agency-maps-intel` in `functions/api/saas/_auth.js`, `functions/api/saas/knowledge-search.js`, and `app/index.html`.
3. **Edge API (`functions/api/saas/maps-intel.js`)**: Implement `GET` (cached Texas corridor snapshots + grid templates) and `POST` (`grid-plan`, `ingest`, `analyze-gaps`, `start-job`, `job-status`) with CSV/JSON parsing, deduplication, 0–100 B2B prospect scoring, competitor spam flagging, and SSRF protection.
4. **Connect System Integration**: Wire `tsbr_maps_intel` (18th MCP tool) & `tsbr://catalog/texas-grid-templates` (7th resource) in `functions/api/mcp.js`, document `/api/saas/maps-intel` in `functions/api/openapi.json.js`, add `mapsIntel` in `functions/api/saas/integrations.js`, add `maps.harvested` & `ingest-maps` in `functions/api/saas/webhooks.js`, add `maps` subcommands in `cli/tsbr.mjs`, and add `scripts/tsbr-maps-worker.ps1`.
5. **Admin Dashboard UI**: Add **Map Pack Harvester** sidebar tab (`#tab-maps-intel`) in `app/admin.html`, `app/app.css`, and `app/app.js` with 7×7 Grid Query Builder, CSV/JSON Importer, Scored Lead & Spam Table with filter chips, CSV Export, and 1-click Audit/Provision handoffs.
6. **Tests, Brain Sync & Live Deploy**: Expand `tests/api/integrations-mcp.test.mjs`, `tests/e2e/playwright-audit.mjs`, and `scripts/ops-doctor.ps1`; sync Vector Brain; run `setup-production.ps1` and live `ops-doctor.ps1`.
