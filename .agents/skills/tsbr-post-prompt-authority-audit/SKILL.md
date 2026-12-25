---
name: tsbr-post-prompt-authority-audit
description: Enforces a mandatory post-prompt audit, error-fix, SEO/AEO/GEO/UX screenshot check, second-order self-audit, and upgrade loop after every TSBR website or Growth OS change before replying.
---

# TSBR Post-Prompt Authority & Self-Upgrade Audit

Run this 5-phase loop after **every** prompt or command that modifies files, templates, styles, scripts, APIs, or configs inside `TSBRENTERPRISES LOCAL-website`.

## Checklist
- [ ] **Phase 1 — Build & Live Multi-Layer Audit:** Run `python _build.py`, `python scripts/sync-knowledge.py --dry-run`, `.\scripts\run-all-tests.ps1`, and live Playwright desktop (`1440px`) + mobile (`390px`) screenshot/console checks.
- [ ] **Phase 2 — Fix Root Causes:** Resolve every visual misalignment, contrast defect, missing CSS class, schema gap, accessibility issue, or failing check at its source (`_build.py`, `_content.py`, `css/site.css`, `js/site.js`, `functions/api/*`).
- [ ] **Phase 3 — Second-Order Self-Audit:** Critique what could have been brainstormed, planned, or engineered better (SEO/AEO/GEO richness, conversion clarity, WCAG 2.2 AA accessibility, API resilience).
- [ ] **Phase 4 — Execute Top 1–3 Upgrades + Regression Guard:** Implement the highest-leverage upgrades and lock them in with assertions in `tests/security/static-integrity.py` or `tests/e2e/playwright-audit.mjs` (max 2 passes).
- [ ] **Phase 5 — Final Gate:** Re-run `python _build.py` and `.\scripts\run-all-tests.ps1` after the final edit, confirm exit code `0`, and report concisely with evidence.
