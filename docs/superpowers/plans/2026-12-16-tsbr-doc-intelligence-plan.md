# TSBR Growth OS — Document Intelligence & OCR Engine Implementation Plan

**Date:** 2026-12-16  
**Design Spec:** `docs/superpowers/specs/2026-12-16-tsbr-doc-intelligence-design.md`

## Implementation Tasks
1. **Skill, SOP, Spec, Plan & Docs**:
   - Create `.agents/skills/tsbr-doc-intelligence/SKILL.md`
   - Create `knowledge/document-intelligence-ocr-sop.md` (with valid YAML frontmatter)
   - Update `GEMINI.md`, `AGENTS.md`, `.env.example`, `llms.txt`, `llms-full.txt`, `integrations/README.md`.
2. **Edge API & Vector Brain Isolation**:
   - Build `functions/api/saas/doc-intel.js` (`GET/POST`, SSRF guard, Gemini/OpenRouter multimodal vision parsing, deterministic Texas B2B NAP/entity/table extraction, GBP evidence scoring, Vector Brain sync)
   - Whitelist `agency-docs-intel` in `functions/api/saas/_auth.js`, `functions/api/saas/knowledge-search.js`, and `app/index.html`.
3. **CLI Runner, OpenAPI, Integrations, Webhooks, CLI & Local Worker**:
   - Update `functions/api/saas/cli-exec.js` (`19` commands / `8` catalogs)
   - Update `functions/api/openapi.json.js`, `functions/api/saas/integrations.js`, `functions/api/saas/webhooks.js`
   - Update `cli/tsbr.mjs` (`doc status|parse|ocr|nap`) and create `scripts/tsbr-ocr-worker.ps1`.
4. **Admin Dashboard UI (`/app/admin`)**:
   - Add `Doc Intelligence` (`OCR`) sidebar tab & `#tab-doc-intel` workspace in `app/admin.html` & `app/app.js` (file drop/upload, URL/text input, 3-mode selector, Markdown/NAP/JSON tabs, Copy/Download `.md`, and 1-click Provision Client / Audit `/app/` / Send to Studio handoffs).
5. **TDD Tests, Playwright E2E, Vector Brain Sync & Live Verification**:
   - Expand `tests/api/integrations-cli.test.mjs`, `tests/e2e/playwright-audit.mjs`, `scripts/ops-doctor.ps1`
   - Sync Vector Brain (`python scripts/sync-knowledge.py --upsert --sync-memory`)
   - Deploy live via `.\scripts\setup-production.ps1`, run `.\scripts\ops-doctor.ps1 -IncludePlaywright`, test live CLI, and visually inspect `saas-admin-doc-intel.png`.
