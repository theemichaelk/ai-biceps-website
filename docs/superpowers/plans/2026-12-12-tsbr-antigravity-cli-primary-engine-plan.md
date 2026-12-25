# TSBR Growth OS — Antigravity CLI (`agy`) Primary Engine & Full CLI-Native Plan

**Date:** 2026-12-15  
**Design Spec:** `docs/superpowers/specs/2026-12-12-tsbr-antigravity-cli-primary-engine-design.md`

## Implementation Tasks
1. **Remove Legacy MCP Layer**: Delete `functions/api/mcp.js`, `cli/tsbr-mcp.mjs`, `.agents/mcp_config.json`, `.well-known/mcp.json`, `integrations/mcp-client-configs.json`, and `tests/api/integrations-mcp.test.mjs`.
2. **Build Unified CLI Command Runner & Upgrade TSBR CLI**:
   - Create `functions/api/saas/cli-exec.js` (`18` commands + `7` catalogs)
   - Upgrade `cli/tsbr.mjs` (`commands`, `catalog`, `exec`, `agy status|ask|bridge`, `ask --engine auto|agy|api`, `llm-config`)
   - Update `cli/package.json` and `integrations/cli-agent-configs.json`.
3. **Update Edge APIs, Discovery Manifests & Admin UI**:
   - Update `functions/api/saas/integrations.js`, `functions/api/openapi.json.js`, `functions/api/saas/_auth.js`, `.well-known/ai-plugin.json`, `llms.txt`, `llms-full.txt`
   - Replace Admin **Integrations & MCP** with **Antigravity CLI (`AGY`)** and **Live Antigravity & TSBR CLI Runner** in `app/admin.html` & `app/app.js`.
4. **Update Skills, SOPs, Tests, Ops Doctor & Deploy Live**:
   - Create `tests/api/integrations-cli.test.mjs`, update `scripts/run-all-tests.ps1`, `scripts/ops-doctor.ps1`, `tests/e2e/playwright-audit.mjs`
   - Sync Vector Brain, deploy live via `.\scripts\setup-production.ps1`, verify `OPS DOCTOR: ALL SYSTEMS 100% HEALTHY` and confirm `/api/mcp` & `/.well-known/mcp.json` return `HTTP 404`.
