# TSBR Growth OS — Antigravity CLI (`agy`) Headless Primary Engine & CLI-Native Architecture Design Spec

**Date:** 2026-12-15  
**Status:** Approved (Full CLI-Native Replacement of MCP)  
**Scope:** Strictly inside `TSBRENTERPRISES LOCAL-website`

## 1. Intent & Why
Replace legacy MCP server/protocol overhead (`/api/mcp`, `cli/tsbr-mcp.mjs`, `mcp_config.json`, `.well-known/mcp.json`, MCP Playground) with a lean, **100% CLI-native architecture** powered by:
1. **Google Antigravity CLI (`agy`)** in non-interactive headless print mode (`agy -p "<prompt>" --output-format json --disable-slash-commands --effort low`) as the **Tier 1 primary text engine**, with automatic failover to **Direct Gemini API → OpenRouter → OpenAI / Anthropic → deterministic TSBR rules** for multimodal tasks (TTS WAV audio, Nano Banana / fal.ai images, Flow video, embeddings) or offline edge runs.
2. **TSBR CLI (`cli/tsbr.mjs` / `.\scripts\tsbr.ps1`) & Unified Edge CLI Command Runner (`GET/POST /api/saas/cli-exec`)** exposing all 18 structured TSBR commands and 7 live catalogs directly over JSON — zero tool-schema context bloat, 100% parity between terminal, Antigravity CLI agents, and the Admin Dashboard Live CLI Runner.
3. **Authenticated Local HTTP Bridge (`cli/tsbr-agy-bridge.mjs` + `scripts/tsbr-agy-bridge.ps1`)** on `127.0.0.1:8788` with SSRF-protected `TSBR_AGY_BRIDGE_URL` support in `_llm_router.js`.
