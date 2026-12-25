---
playbook_id: tsbr-antigravity-cli-headless
name: TSBR Antigravity CLI (agy) Headless Primary Engine & CLI-Native Playbook
triggers:
  - antigravity cli headless
  - agy local text engine
  - tsbr cli runner
  - agy bridge
target_phase: operations
namespace: internal-sops
verification_checks:
  - agy --version succeeds and prints active Antigravity CLI version
  - node cli/tsbr-agy-cli.mjs --status detects agy.exe and routes text vs multimodal tasks accurately
  - GET /api/saas/cli-exec returns all 18 structured CLI commands and 7 catalogs
---

# TSBR Antigravity CLI (`agy`) Headless Primary Engine & CLI-Native SOP

## 1. Purpose
Standardize how TSBR Growth OS operates as a **CLI-native AI platform** powered by:
1. **Antigravity CLI Headless Text Engine**: `agy -p "<prompt>" --output-format json --disable-slash-commands --effort low` as the **Tier 1 primary text engine**, with automatic failover to Direct Gemini API and OpenRouter whenever Antigravity CLI cannot perform a task or is unavailable.
2. **TSBR Structured JSON CLI (`node cli/tsbr.mjs` / `.\scripts\tsbr.ps1`) & Edge Runner (`POST /api/saas/cli-exec`)**: All 18 agency commands and 7 live catalogs callable directly from terminal, Antigravity CLI agents, scripts, OpenAPI 3.1, and signed webhooks with zero schema bloat.

## 2. Capability Matrix (When Antigravity CLI Runs vs. When APIs Take Over)

| Task Category | Primary Engine | Fallback Chain |
|---|---|---|
| Executive briefs, SEO audits, 90-day plans, drop debugging, agent squads, social copy, Map Pack gap teardowns, infographic specs, Notebook podcast scripts | **Antigravity CLI (`agy`) Headless** (`agy -p ... --output-format json`) | Direct Gemini API → OpenRouter (`Gemini 4 Neon/Carbon`) → Deterministic TSBR Rules |
| Notebook Audio WAV synthesis (`notebook-audio-tts`) | **Direct Gemini 3.8 Flash TTS** | fal.ai Kokoro Neural Voice → Browser Speech |
| Editorial Images & Infographic Art (`image`) | **fal.ai Flux / Nano Banana / Gemini Nano Banana 3** | Cross-provider image failover |
| Motion Video (`flow-video`) | **fal.ai MiniMax / Kling Video Queue** | 4-scene Google Flow Storyboard |
| Vector Brain Semantic Search & Tenant Upserts | **TSBR Vector Brain** | Local Search Index |

## 3. Running the Authenticated Local Bridge (Optional for Live Web SaaS)
Cloudflare Pages Edge Functions run in V8 isolates and cannot spawn local OS binaries directly. To let `/app/admin` and live edge endpoints also prioritize your local Antigravity CLI:
1. Launch the authenticated bridge: `.\scripts\tsbr-agy-bridge.ps1` (binds to `http://127.0.0.1:8788`, protected by `TSBR_AGY_BRIDGE_TOKEN` or `TSBR_SAAS_ACCESS_CODE`).
2. Expose securely via Cloudflare Tunnel (`cloudflared tunnel --url http://127.0.0.1:8788`) or pass `X-TSBR-Agy-Bridge-Url` in the Admin Provider Vault.
3. Set `TSBR_AGY_BRIDGE_URL` and `TSBR_AGY_BRIDGE_TOKEN` in `.env` / Cloudflare Pages secrets.
4. When your workstation is offline, `_llm_router.js` fails over automatically to Direct Gemini API and OpenRouter with zero user-facing errors.

## 4. Security & Hygiene
- **SSRF Protection**: `_llm_router.js` rejects cloud metadata hosts (`169.254.169.254`, `metadata.google.internal`) and non-HTTP(S) schemes on bridge URLs.
- **No Public Exposure**: `.agents/` and `cli/` are excluded in `deploy.config.json` so internal skills and scripts are never deployed to Cloudflare static assets.
