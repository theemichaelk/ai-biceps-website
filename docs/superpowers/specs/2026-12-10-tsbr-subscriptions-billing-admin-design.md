---
spec_id: tsbr-subscriptions-billing-admin-v1
title: TSBR Live Subscriptions, Real Client Billing, Admin Control & Obsidian Kinetic Theme
date: 2026-12-10
status: approved
owner: Mike Kaswatuka / TSBR Enterprises
---

# Design Spec: Live Subscriptions, Client Billing, Admin Portal & Obsidian Kinetic Theme

## 1. Objective
Connect all 10 live TSBR Growth OS engines and all 6 agency services to 4 subscription tiers (`starter-audit`, `local-velocity`, `multi-metro-growth`, `enterprise-texas`), enable live self-serve client sign-ups and real client billing/invoicing, provide full Agency Admin control with an embedded `/app/` workspace, and unify the brand under the Obsidian Architectural Kinetic Morph Theme with official TSBR logos and favicons.

## 2. Subscription Tiers, Active Services & Module Entitlements (`functions/api/saas/_catalog.js`)
1. **Starter Audit (`15-Point Audit` · `$0 / one-time`):** 15-Point Socratic Audit Wizard + Active Services Fulfillment (Starter).
2. **Single Metro (`Local Velocity` · `$795/mo`, `$635/mo` Annual -20%):** + 90-Day GBP Velocity Planner, 3 Parallel SEO Workers, 4-Phase Ranking Drop Debugger, Live URL Deliverable Verifier.
3. **Most Popular (`Multi-Metro Growth` · `$1,495/mo`, `$1,195/mo` Annual -20%):** + 4 Preset Multi-Agent Squads (10 Agents), E-E-A-T & AI Overview Snippet Grader, full TSBR Growth OS Client Portal access.
4. **Statewide (`Enterprise Texas` · `Custom / multi-branch`):** + Semantic Cannibalization Matrix, Dedicated Tenant Vector Brain Search, Unlimited Texas branches, Executive SLA & custom branch billing.

## 3. Live Endpoints & Data Persistence
- `POST /api/signup-subscription`: Public self-serve signup from `contact.html` (`?plan=&billing=`). Persists live subscription in `agency-subscriptions`, generates `TSBR-CL-*` client portal token + isolated `tenant-*` namespace, creates live invoice (`INV-TSBR-*`) in `agency-billing` (+ Stripe Checkout session when `STRIPE_SECRET_KEY` is configured), and notifies Mike Kaswatuka.
- `GET/POST /api/saas/auth-login`: Authenticates Agency Admin (`TSBR_SAAS_ACCESS_CODE`) or Client Portal Token (`TSBR-CL-*`), blocking archived/cancelled clients cleanly.
- `GET/POST /api/saas/subscriptions`: Full Admin control (`create`, `update`, `update-plan`, `toggle-status`, `regenerate-token`, `archive`), including custom monthly rates, per-client feature grants/revokes, and billing status.
- `GET/POST /api/saas/billing`: Admin billing ledger (`create-invoice`, `mark-paid`, `mark-overdue`, `refund`, `void`) with live Stripe Checkout session creation and automatic subscription billing-status synchronization.
- `GET/POST /api/billing-checkout`: Hosted Client Invoice & Payment Checkout backing `/app/billing.html?inv=INV-...`, supporting live Stripe Checkout or verified ACH/Card/PO settlement with printable receipts (`RCPT-*`).
- `POST /api/saas/service-execute`: Subscription-gated fulfillment engine enforcing tier rank, custom overrides, and active status (`HTTP 403` when locked or paused unless Agency Admin Override is enabled).

## 4. Visual System, Branding & Navigation Flow
- **Obsidian Architectural Kinetic Morph Theme:** `#040406` pitch obsidian canvas, `#e11d2e` TSBR crimson accents, GPU-accelerated morphing metaballs + interactive harmonic spline canvas + 3-state hero particle vortex (`prefers-reduced-motion` compliant, auto-pauses when hidden).
- **Official Brand Assets:** Official TSBR horizontal logo (`assets/icons/logo.png`) in header, footer, SaaS topbars, Admin Login gate, and Client Invoices; crisp multi-resolution circular emblem favicons (`favicon.ico` 16/32/48/64 + PNG/Apple/Android/MS icons) with cache-busting query strings.
- **Ask US Advisor:** Header, mobile nav, floating drawer, and quick-search prompt branded **Ask US** backed by `/api/ask`.
- **Embedded `/app/` in Admin Portal:** `app/admin.html` Tab 04 embeds the live `/app/` workspace (`?embed=1`) with synced client subscription context and module switcher.
