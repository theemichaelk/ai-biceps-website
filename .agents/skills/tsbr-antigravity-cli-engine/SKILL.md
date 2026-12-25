---
name: tsbr-antigravity-cli-engine
description: Official TSBR Growth OS integration for Google Antigravity CLI (agy) headless print mode as primary local text engine and CLI-native TSBR workflow execution via node cli/tsbr.mjs with automatic multimodal/edge API fallback.
---

# TSBR Antigravity CLI (`agy`) Primary Engine & CLI-Native Skill

Use this skill whenever operating, configuring, debugging, or extending **Google Antigravity CLI (`agy`)** and **TSBR CLI (`cli/tsbr.mjs`)** as the primary agent and automation interface for **TSBR Growth OS**.

## Core Routing Rule (CLI-Native, Primary-First, Multimodal-Safe)
1. **Text Generation Tasks** (`ask`, `audit`, `plan`, `debug`, `squad`, `infographic-spec`, `audio-script`, `maps-gap-brief`, `social-copy`, `deep-brief`):
   - **Tier 1 (Primary):** Invoke official Antigravity CLI in non-interactive headless print mode (`agy -p "<prompt>" --output-format json --disable-slash-commands --effort low --print-timeout 45s`) locally via `cli/tsbr-agy-cli.mjs` or via the authenticated TSBR Local Bridge (`TSBR_AGY_BRIDGE_URL`).
   - **Tier 2+ (Automatic Fallback):** If `agy` is offline, unauthenticated, times out, or fails, fall back transparently to **Direct Gemini API → OpenRouter → OpenAI / Anthropic → deterministic TSBR rules**.
2. **Non-Text / Multimodal Tasks** (`notebook-audio-tts`, `image`, `flow-video`, `vector-embeddings`):
   - `canAgyCliHandle(taskType)` returns `false` for binary audio/image/video synthesis and embeddings so TSBR routes them directly to **Gemini 3.8 Flash TTS / Nano Banana 3 / fal.ai / Vector Brain**.

## CLI-Native Tool Execution (Antigravity CLI + TSBR CLI)
Agents and operators run TSBR Growth OS directly through the structured JSON CLI (`node cli/tsbr.mjs` / `.\scripts\tsbr.ps1`) or HTTP runner (`POST /api/saas/cli-exec`):
```powershell
agy --version
.\scripts\tsbr.ps1 agy status
.\scripts\tsbr.ps1 agy ask "Summarize TSBR Growth OS Houston Map Pack strategy in 2 bullets"
.\scripts\tsbr.ps1 commands
.\scripts\tsbr.ps1 audit --biz "Lone Star Industrial HVAC" --metro Houston --json
.\scripts\tsbr.ps1 maps grid --metro Houston --keyword "Commercial HVAC" --grid 7x7 --json
.\scripts\tsbr.ps1 doc parse --file .\client-capability.pdf --client "Lone Star Industrial HVAC" --json
.\scripts\tsbr.ps1 catalog plans --json
.\scripts\tsbr-agy-bridge.ps1 -CheckOnly
```
