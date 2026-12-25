# TSBR Growth OS — Universal Antigravity CLI, TSBR CLI, OpenAPI & Automation Connect Guide

Connect **TSBR Growth OS** to **Google Antigravity CLI (`agy`)**, coding agents, terminals, OpenAPI clients, and no-code automation platforms — 100% CLI-native with zero protocol bloat.

## 1. Official Google Antigravity CLI (`agy`) Primary Headless Engine
- **Primary Local Text Engine**: `cli/tsbr-agy-cli.mjs` invokes `agy -p "<prompt>" --output-format json --disable-slash-commands --effort low` as Tier 1 primary for text generation, automatically delegating non-text/multimodal tasks (`notebook-audio-tts`, `image`, `flow-video`, `embeddings`) and offline/timeout requests to Direct Gemini API / OpenRouter / fal.ai.
- **CLI Commands & Authenticated Local Bridge**:
  ```powershell
  .\scripts\tsbr.ps1 agy status
  .\scripts\tsbr.ps1 agy ask "Write a 3-point Houston GBP velocity checklist"
  .\scripts\tsbr-agy-bridge.ps1
  ```

## 2. Official TSBR Growth OS CLI & Edge Command Runner (`18` Commands · `7` Catalogs)
- **Edge Command Runner**: `GET/POST https://tsbr-enterprises.pages.dev/api/saas/cli-exec`
- **Local CLI**: `node cli/tsbr.mjs` (or `.\scripts\tsbr.ps1`)
- **Ready-to-Use Agent Configs**: `integrations/cli-agent-configs.json` (or `node cli/tsbr.mjs llm-config --client antigravity|claude|cursor|openai|n8n`)
```powershell
# Health, live connectors & full command list
.\scripts\tsbr.ps1 health
.\scripts\tsbr.ps1 commands

# Run 15-Point Texas SEO Audit (machine-readable JSON)
.\scripts\tsbr.ps1 audit --biz "Lone Star Industrial HVAC" --metro "Houston" --json

# Manage live client subscriptions & billing
.\scripts\tsbr.ps1 subs list
.\scripts\tsbr.ps1 billing list
.\scripts\tsbr.ps1 billing invoice --biz "Lone Star Industrial HVAC" --plan multi-metro-growth

# Query structured catalogs or run any command via Edge Runner
.\scripts\tsbr.ps1 catalog plans --json
.\scripts\tsbr.ps1 exec --cmd search --args '{"query":"Houston Map Pack"}' --json
```

## 3. OpenAPI 3.1, ChatGPT Actions, LangChain, CrewAI & `llms.txt`
- **OpenAPI 3.1 Spec**: `https://tsbr-enterprises.pages.dev/api/openapi.json`
- **AI Plugin Manifest**: `https://tsbr-enterprises.pages.dev/.well-known/ai-plugin.json`
- **LLM Site Index**: `https://tsbr-enterprises.pages.dev/llms.txt` and `https://tsbr-enterprises.pages.dev/llms-full.txt`

## 4. Automation Platforms (n8n, Make.com, Zapier, Slack, HubSpot, GoHighLevel)
- **Importable n8n Workflow**: `integrations/n8n-tsbr-workflow.json`
- **Inbound Automation Trigger**: `POST https://tsbr-enterprises.pages.dev/api/saas/webhooks` with `{"action": "inbound-trigger", "workflow": "run-audit" | "provision-client" | "create-invoice" | "execute-service" | "run-squad" | "publish-social" | "ingest-maps", "input": {...}}`
- **Outbound Signed Webhooks**: HMAC-SHA256 signature sent in `X-TSBR-Signature: sha256=<hex>` header along with `X-TSBR-Event` and `X-TSBR-Delivery`.

## 5. Multimodal AI Creative Studio & Provider Vault (`Antigravity CLI + Gemini Arsenal + OpenRouter + fal.ai`)
- **Provider Vault & Live Ping**: `GET/POST https://tsbr-enterprises.pages.dev/api/saas/ai-providers`
- **Creative Studio**: `POST https://tsbr-enterprises.pages.dev/api/saas/studio` (`infographic`, `notebook-audio`, `image`, `flow-video`, `flow-video-poll`, `deep-brief`)
- **CLI Commands**:
  ```powershell
  .\scripts\tsbr.ps1 providers test
  .\scripts\tsbr.ps1 studio infographic --biz "Lone Star HVAC" --metro "Houston" --topic "Map Pack Velocity"
  .\scripts\tsbr.ps1 studio audio --biz "Lone Star HVAC" --metro "Houston" --topic "AI Overviews Briefing"
  ```
- **Optional Session BYOK Headers**: `X-TSBR-Gemini-Key`, `X-TSBR-OpenRouter-Key`, `X-TSBR-Fal-Key`, `X-TSBR-Agy-Bridge-Url`, `X-TSBR-Agy-Bridge-Token`

## 6. TSBR Map Pack Harvester & GBP Intelligence Engine
- **Edge Endpoint**: `GET/POST https://tsbr-enterprises.pages.dev/api/saas/maps-intel`
- **Capabilities**: 3x3 / 5x5 / 7x7 Texas geo-grid generation across 8 Texas metros, RFC-4180 CSV & JSON harvest ingestion, automatic deduplication, 0–100 B2B prospect scoring, Competitor Map Pack Spam detection, AI Top-3 Gap Teardown, Vector Brain persistence (`agency-maps-intel` + `tenant-<slug>`), and optional SSRF-protected remote worker bridge (`TSBR_MAPS_HARVESTER_URL`).
- **CLI & Local Worker Commands**:
  ```powershell
  .\scripts\tsbr.ps1 maps grid --metro Houston --keyword "commercial hvac" --grid 7x7
  .\scripts\tsbr.ps1 maps ingest --file .\harvest.csv --metro Houston
  .\scripts\tsbr.ps1 maps analyze --metro Houston --keyword "commercial hvac"
  .\scripts\tsbr-maps-worker.ps1 -Metro Houston -Keyword "commercial hvac" -Grid 5x5
  ```

## 7. TSBR Document Intelligence & OCR Engine
- **Edge Endpoint**: `GET/POST https://tsbr-enterprises.pages.dev/api/saas/doc-intel`
- **Modes**: `doc-parse` (PDF/brochure/report → reading-order Markdown & tables), `ocr-text` (screenshot/signage OCR), `nap-extract` (Texas B2B NAP + 0–100 GBP verification/reinstatement readiness).
- **CLI & Local Folder Worker**:
  ```powershell
  .\scripts\tsbr.ps1 doc parse --file .\client-capability.pdf --client "Lone Star Industrial HVAC" --json
  .\scripts\tsbr.ps1 doc ocr --file .\storefront.jpg --metro Houston --json
  .\scripts\tsbr.ps1 doc nap --file .\gbp-letter.png --json
  .\scripts\tsbr-ocr-worker.ps1 -InputPath .\client-docs -Mode doc-parse -Client "Lone Star Industrial HVAC"
  ```
