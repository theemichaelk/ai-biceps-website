---
name: tsbr-maps-harvester
description: Plan, execute, ingest, score, and analyze Google Maps & GBP competitor/prospect datasets across Texas B2B corridors using TSBR Map Pack Harvester, 7x7 geo-grid tiling, spam defense detection, and TSBR Vector Brain sync.
---

# TSBR Map Pack Harvester & GBP Intelligence Skill

## When to Use
Invoke when planning a Texas B2B Google Maps harvest, building a 7×7 Map Pack geo-grid query set, ingesting CSV/JSON GBP competitor or prospect exports into TSBR Growth OS, scoring unclaimed/weak-GBP commercial leads, detecting competitor Map Pack spam, or powering a 15-Point Audit with real local market data.

## Architecture (Hybrid Edge + Local/Docker Worker)
1. **Cloudflare Edge Engine (`/api/saas/maps-intel`)**:
   - `grid-plan`: Generates 7×7 Texas corridor bounding-box queries, target keywords, and safe Docker/worker run parameters.
   - `ingest`: Parses CSV or JSON Maps exports, deduplicates by Place ID / CID / normalized name+phone, calculates a **0–100 B2B Prospect Opportunity Score**, detects **Competitor Map Pack Spam**, and persists records to `agency-maps-intel` / `tenant-<slug>` in the TSBR Vector Brain.
   - `analyze-gaps`: Runs Gemini / OpenRouter Top-3 competitor category, review velocity, and spam-defense teardown.
   - `start-job` & `job-status`: Proxies live crawl jobs to an optional self-hosted worker configured via `TSBR_MAPS_HARVESTER_URL` (`/api/v1/jobs`) with strict SSRF protection.
2. **Local / Docker Worker Helper (`scripts/tsbr-maps-worker.ps1`) & CLI (`cli/tsbr.mjs`)**:
   - Run `.\scripts\tsbr.ps1 maps grid --metro "Houston" --vertical "Commercial HVAC"` to generate corridor queries.
   - Run `.\scripts\tsbr.ps1 maps ingest --file .\leads.csv --metro "Houston"` to score and sync exports directly to TSBR Growth OS.

## Mandatory Guardrails
1. **Zero Secret Leakage**: Never paste or log proxy credentials, API tokens, or access codes in chat or tracked files. Pass proxies only via local environment/file paths.
2. **Conservative Crawl Defaults**: Start with shallow depth (`depth=1–2`), bounded concurrency, and single-query validation before launching full 7×7 Texas corridor grid runs.
3. **Preserve Partial Output**: If a crawl stops early or returns fewer rows than requested, ingest and clearly mark partial results without discarding collected leads.
4. **Evidence-Based Scoring**: Score B2B prospects deterministically from observable GBP gaps (unclaimed profile, missing website, rating `< 4.3`, reviews `< 25`, missing phone/hours/email) and flag competitor spam patterns (keyword-stuffed legal names, duplicate phones/addresses, category mismatch).

## Required Workflow
1. Choose target Texas metro (`Houston`, `Dallas`, `Fort Worth`, `Arlington / DFW`, `Austin`, `San Antonio`, `Plano / Frisco`, or `Statewide`) and B2B vertical.
2. Generate corridor grid queries via `/api/saas/maps-intel` (`action: "grid-plan"`) or `.\scripts\tsbr.ps1 maps grid`.
3. Execute local/remote worker harvest (or export CSV/JSON) and ingest via Admin Dashboard **Map Pack Harvester** tab, CLI (`maps ingest` / `POST /api/saas/cli-exec`), or Webhook (`ingest-maps`).
4. Review Hot Prospects (`score >= 60`), Unclaimed GBPs, and Spam Suspects; launch 1-click **15-Point Audit** or **Provision Client** directly from the scored table.
