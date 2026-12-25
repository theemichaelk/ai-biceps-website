---
playbook_id: social-connect-16-channels-sop
name: TSBR 16-Platform Social Connect & Multi-Channel Publishing SOP
triggers:
  - social connect
  - facebook instagram twitter youtube tiktok
  - linkedin pinterest snapchat tumblr twitch flickr medium reddit quora
  - multi-channel publishing
target_phase: Ongoing Social & Entity Authority
namespace: internal-sops
verification_checks:
  - All 16 canonical social channels registered in /api/saas/social-connect and persisted to agency-social
  - SSRF private-IP and loopback blocking enforced on all social profile and webhook bridge URLs
  - Twitter/X adaptation strictly enforces <= 280 characters while LinkedIn, Medium, Reddit, and Quora adapt tone natively
  - Outbound social webhook bridge dispatches sign payloads with HMAC-SHA256 in X-TSBR-Signature
---

# TSBR 16-Platform Social Connect & Multi-Channel Publishing SOP

## Purpose
Unified agency and client social connectivity across all **16 supported networks** via Direct Platform APIs, Signed Automation Webhook Bridges (n8n / Make.com / Zapier / CRM), and brand profile entity links.

## Supported 16 Social Platforms
1. **Meta & Visual (5)**: `facebook-business-page`, `facebook-pages`, `instagram`, `pinterest`, `flickr`
2. **B2B & Search Authority (3)**: `linkedin`, `linkedin-company-page`, `twitter`
3. **Video & Live Streaming (4)**: `youtube-channel`, `tiktok`, `snapchat`, `twitch`
4. **Community & Editorial (4)**: `medium`, `tumblr`, `reddit`, `quora`

## Operating Endpoints & Tooling
- REST API: `GET/POST /api/saas/social-connect` (`list`, `connect`, `verify`, `disconnect`, `publish`)
- Edge CLI Runner: `POST /api/saas/cli-exec` (`command: "social"` / `"social-publish"`) + Catalog `catalog social-channels`
- Inbound Webhook Workflow: `POST /api/saas/webhooks` (`action: "inbound-trigger"`, `workflow: "publish-social"`)
- CLI: `.\scripts\tsbr.ps1 social list | connect | verify | publish`
- Admin Dashboard UI: `/app/admin` → **Antigravity CLI** → **Social Connect Hub**
