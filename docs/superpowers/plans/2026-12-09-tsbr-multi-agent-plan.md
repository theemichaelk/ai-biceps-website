---
plan_id: tsbr-multi-agent-phase1-4
spec: docs/superpowers/specs/2026-12-09-tsbr-multi-agent-design.md
date: 2026-12-09
status: completed
---

# Implementation Plan: TSBR Multi-Agent Architecture

1. Author 4 canonical TSBR domain plugins under `plugins/` + `scripts/compile-agents.py` + `tests/security/plugin-lint.py`.
2. Write TDD contract tests in `tests/api/agents-orchestration.test.mjs` covering `team-run`, `cannibalization-scan`, `content-audit`, `knowledge-search`, tiered routing, and SSRF rejection.
3. Upgrade `_gemini.js`, harden `verify-deliverable.js`, implement `team-run.js`, `cannibalization-scan.js`, `content-audit.js`, and `knowledge-search.js`.
4. Build `app/teams.html` and the Admin Knowledge Brain console on `app/index.html`.
5. Compile agents, sync TSBR Vector Brain (`public-site`, `internal-sops`, `project-memory`, `agent-personas`), deploy to Cloudflare Pages, and verify 100% pass locally and live.
