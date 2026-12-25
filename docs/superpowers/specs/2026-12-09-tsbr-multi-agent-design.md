---
spec_id: tsbr-multi-agent-v1
title: TSBR Growth OS Multi-Agent Squads, Cannibalization Detector & Tiered Routing
date: 2026-12-09
status: approved
---

# Design Spec: TSBR Multi-Agent Architecture

## 1. Architecture
- Canonical domain plugins live under `plugins/tsbr-{seo-core,aeo-snippets,growth-ops,edge-security}/` (excluded from static Cloudflare Pages uploads via `deploy.config.json`).
- `scripts/compile-agents.py` validates every agent/command/skill YAML frontmatter, compiles `functions/api/saas/_agents_manifest.js`, and upserts personas into the TSBR Vector Brain `agent-personas` namespace.
- `functions/api/saas/_gemini.js` routes `tier: "fast"` vs `tier: "deep"` workloads cleanly.
- Authenticated multi-agent SaaS endpoints:
  - `POST /api/saas/team-run` — dispatches preset multi-agent squads (`texas-launch`, `ai-overview-win`, `cannibalization-rescue`, `b2b-lead-amplifier`) in parallel.
  - `POST /api/saas/cannibalization-scan` — detects competing Texas metro/service pages using TSBR Vector Brain cosine similarity.
  - `POST /api/saas/content-audit` — scores E-E-A-T + Google AI Overview snippet readiness.
- Security hardening: `functions/api/saas/verify-deliverable.js` blocks SSRF targets (`localhost`, loopback, RFC1918 private networks, metadata IPs, non-HTTP schemes).
- UI: `app/teams.html` exposes 1-click Agent Squads, live Cannibalization Matrix, and E-E-A-T Content Grader.
