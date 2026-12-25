---
playbook_id: multimodal-creative-studio-sop
name: TSBR Multimodal AI Creative Studio & Provider Vault SOP
triggers:
  - infographic maker
  - notebook audio overview
  - nano banana image
  - google flow video
  - gemini 4 openrouter fal ai
target_phase: Ongoing Creative Operations
namespace: internal-sops
verification_checks:
  - Agency Vault secrets live in Cloudflare Pages encrypted secrets and local .env only
  - All 3 AI providers (Gemini Arsenal, OpenRouter, fal.ai) pass /api/saas/ai-providers live ping
  - Notebook Infographic Maker renders zero-typo SVG plus optional Nano Banana visual
  - Notebook Audio Overview synthesizes playable Gemini 3.8 Flash TTS WAV
---

# TSBR Multimodal AI Creative Studio & Provider Vault SOP

## Purpose
Standard operating procedure for TSBR Enterprises Agency Admins and subscribed Texas B2B clients using the **TSBR AI Creative Studio** (`/api/saas/studio`) and **AI Provider Vault** (`/api/saas/ai-providers`).

## Connected AI Providers & Automatic Failover
1. **Google Gemini Arsenal (`GEMINI_API_KEY`)**:
   - Fast synthesis: `gemini-3.5-flash-lite`
   - Deep reasoning: `gemini-4-hydrogen` / `gemini-4-neon` / `gemini-4-carbon` (with seamless OpenRouter failover on demand spikes)
   - Notebook Audio Overview TTS: `gemini-3.8-flash-tts` (native WAV audio generation)
   - Direct Image: `gemini-nano-banana-3`
2. **OpenRouter Multi-LLM Gateway (`OPENROUTER_API_KEY`)**:
   - Unified access to `google/gemini-4-neon`, `google/gemini-4-carbon`, `anthropic/claude-sonnet-5.5`, `openai/gpt-6.2-astra`, and `perplexity/sonar-pro` live web research.
   - Serves as automatic zero-downtime failover for all TSBR Growth OS text endpoints.
3. **fal.ai Multimodal Creative Engine (`FAL_KEY`)**:
   - High-resolution images: `fal-ai/nano-banana`, `fal-ai/flux/schnell`, `fal-ai/flux-pro/v1.1`
   - Motion video (Google Flow reels): `fal-ai/minimax/video-01`, `fal-ai/kling-video/v1.6/standard/text-to-video`
   - Neural voice fallback: `fal-ai/kokoro/american-english`

## Client & Admin BYOK (Bring Your Own Key) Governance
- Agency keys live exclusively in encrypted Cloudflare Pages Secrets and local `.env` (never tracked or deployed in static assets).
- Clients or admins may optionally supply session-only keys via the Admin Studio Vault UI (`sessionStorage`) forwarded over HTTPS headers: `X-TSBR-Gemini-Key`, `X-TSBR-OpenRouter-Key`, `X-TSBR-Fal-Key`.

## Core Studio Workflows
1. **Notebook Infographic Maker (`mode: "infographic"`)**: Distills client audits or notes into a structured JSON infographic spec, renders a zero-typo downloadable Obsidian/Crimson SVG data infographic, and optionally generates a Nano Banana / fal.ai editorial visual companion.
2. **Notebook Audio Overview (`mode: "notebook-audio"`)**: Generates a 2-host executive briefing script (Alex & Jordan) and synthesizes playable WAV audio via Gemini 3.8 Flash TTS.
3. **Nano Banana & fal.ai Image Studio (`mode: "image"`)**: Produces bespoke Texas B2B campaign graphics, GBP posts, and LinkedIn visuals.
4. **Google Flow Video Studio (`mode: "flow-video"` & `"flow-video-poll"`)**: Builds a 4-scene commercial video storyboard and dispatches async fal.ai motion video jobs with secure `queue.fal.run` status polling.
5. **Gemini 4 Deep Strategy Brief (`mode: "deep-brief"`)**: Produces multi-corridor Texas B2B Local SEO and AI Overview strategy briefs using the selected flagship model.
