---
spec_id: tsbr-growth-os-v1
title: TSBR Growth OS — Texas Local SEO SaaS Architecture
date: 2026-12-08
status: approved
owner: Mike Kaswatuka / TSBR Enterprises
---

# Design Spec: TSBR Growth OS (TSBR Vector Brain × Cloudflare Pages)

## 1. Objective
Transform the TSBR Enterprises static website + semantic RAG layer into an AI-native Local SEO SaaS (**TSBR Growth OS**) served at `/app/` on `tsbr-enterprises.pages.dev`, backed by the **TSBR Vector Brain** (`tsbr-knowledge`) and TSBR Intelligence Core.

## 2. Core User Workflows
1. **15-Point Socratic Audit Wizard (`/app/audit.html` → `POST /api/saas/audit-run`):**
   - Scores 5 pillars (GBP Velocity, NAP & Citations, Local On-Page, AI Overview Readiness, Review Trust), synthesizes an executive 15-point Audit Spec grounded in TSBR `internal-sops`, and persists the snapshot into isolated `tenant-<slug>` memory.
2. **90-Day GBP Velocity Sprint Planner (`/app/planner.html` → `POST /api/saas/plan-generate`):**
   - Converts audit gaps + `knowledge/gbp-velocity-sop.md` + `knowledge/client-onboarding-90day.md` into Phase 1 (Days 1–7), Phase 2 (Days 8–30), and Phase 3 (Days 31–90) executable tasks with acceptance checks.
3. **Parallel SEO Execution Workers (`POST /api/saas/worker-dispatch`):**
   - Runs 3 parallel deliverables: Weekly GBP Authority Post, AEO `FAQPage` JSON-LD block, and Texas B2B Review Request Script.
4. **4-Phase Ranking Drop Debugger (`/app/debugger.html` → `POST /api/saas/debug-trace`):**
   - Grounded in `knowledge/ranking-drop-debugger.md`. Traces GBP suspension/edits → NAP drift → On-Page/Schema regression → Competitor spam & velocity delta.
5. **Deliverable Verification Gate (`POST /api/saas/verify-deliverable`):**
   - Fetches a live target URL from Cloudflare Edge (with SSRF protection) and validates HTTP status, `<title>`, `<meta description>`, `<h1>`, canonical, `LocalBusiness`/`FAQPage` JSON-LD validity, and Texas metro signals.
6. **Admin & Dev/Ops Knowledge Brain (`/app/index.html` → `/api/saas/knowledge-search`):**
   - Live vector namespace stats and multi-namespace semantic search across `internal-sops`, `agent-personas`, `project-memory`, `public-site`, and `tenant-*`.
