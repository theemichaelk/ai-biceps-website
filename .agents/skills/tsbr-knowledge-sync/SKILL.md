---
name: tsbr-knowledge-sync
description: Use when rebuilding or updating TSBR Enterprises website pages, Texas metro content, specs/plans, or private SOP playbooks in knowledge/ to sync public and internal chunks into the TSBR Vector Brain and refresh assets/data/search-index.json.
---

# TSBR Knowledge Sync & SEO Intelligence Runbook

## 1. Local Fallback Index Rebuild (Zero Network Required)
```powershell
python _build.py
python scripts/sync-knowledge.py --dry-run
```
Refreshes `assets/data/search-index.json` (public pages & FAQs only) and reports chunk counts for `public-site` and `internal-sops`.

## 2. Full TSBR Vector Brain Sync
```powershell
python scripts/compile-agents.py --upsert
python scripts/sync-knowledge.py --upsert --sync-memory
```
Upserts `public-site`, `internal-sops`, `project-memory` (specs, plans, `GEMINI.md`, `AGENTS.md`, skills), and `agent-personas` while preserving live runtime namespaces (`agency-subscriptions`, `agency-billing`, `agency-maps-intel`, `agency-docs-intel`, `agency-social`, `agency-webhooks`, `tenant-*`) untouched.

## 3. Semantic Retrieval Check
```powershell
python scripts/sync-knowledge.py --query "Houston commercial Map Pack" --top-k 3
```
