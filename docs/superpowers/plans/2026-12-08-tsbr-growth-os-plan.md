---
plan_id: tsbr-growth-os-phase1-4
spec: docs/superpowers/specs/2026-12-08-tsbr-growth-os-design.md
date: 2026-12-08
status: completed
---

# Implementation Plan: TSBR Growth OS (Phases 1–4)

1. Configure Cloudflare Pages Secrets and exclude private directories (`docs`, `tests`, `knowledge`, `plugins`, `.agents`, `GEMINI.md`, `AGENTS.md`, `.env`) in `deploy.config.json`.
2. Establish TSBR Engineering Governance (`GEMINI.md`, `AGENTS.md`), specs/plans, and 5 custom project skills in `.agents/skills/`.
3. Upgrade `knowledge/*.md` playbooks with YAML frontmatter + verification checklists and index `public-site`, `internal-sops`, and `project-memory` via `scripts/sync-knowledge.py`.
4. Build permanent TDD, security, skill-lint, plugin-lint, and Playwright E2E test suites under `tests/` + `scripts/run-all-tests.ps1`.
5. Implement authenticated `/api/saas/*` endpoints and the TSBR Growth OS SaaS portal under `/app/`.
6. Rebuild site, deploy staged public build to Cloudflare Pages, and verify 100% pass locally and live.
