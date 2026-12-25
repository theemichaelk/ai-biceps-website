---
plan_id: tsbr-subscriptions-billing-admin-phase1-5
spec: docs/superpowers/specs/2026-12-10-tsbr-subscriptions-billing-admin-design.md
date: 2026-12-10
status: completed
---

# Implementation Plan: Live Subscriptions, Client Billing, Admin Portal & Obsidian Kinetic Theme

1. Build canonical catalog (`functions/api/saas/_catalog.js`) mapping all 4 tiers, 6 active services, and 10 live SaaS engines with custom per-client grant/revoke overrides.
2. Implement live Edge APIs: `signup-subscription.js`, `billing-checkout.js`, `saas/auth-login.js`, `saas/subscriptions.js`, `saas/billing.js`, and `saas/service-execute.js` persisted to TSBR Vector Brain (`agency-subscriptions`, `agency-billing`, `tenant-*`).
3. Build `app/admin.html` (4-tab Admin & Client Portal with Manage Subscription modal, Billing ledger, Active Services runner, and Embedded `/app/` workspace) and `app/billing.html` (Hosted Client Invoice & Checkout).
4. Apply the Obsidian Architectural Kinetic Morph Theme, official TSBR logos & multi-resolution circular emblem favicons, and **Ask US** advisor branding across all 40 pages.
5. Add TDD tests (`tests/api/subscriptions-services.test.mjs`), expand Playwright E2E + security/mojibake gates, sync live TSBR Vector Brain, deploy to Cloudflare Pages, and verify 100% pass locally and live.
