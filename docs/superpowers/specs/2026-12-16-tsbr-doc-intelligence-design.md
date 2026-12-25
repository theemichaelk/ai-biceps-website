# TSBR Growth OS — TSBR Document Intelligence & OCR Engine Design Spec

**Date:** 2026-12-16  
**Status:** Approved (Approach A — Hybrid Edge Vision-OCR + Optional Local Offline Worker + Full CLI/Admin/Brain Integration)  
**Scope:** Strictly inside `TSBRENTERPRISES LOCAL-website`

## 1. Intent & Why
Equip **TSBR Enterprises** and **TSBR Growth OS** with a 100% white-labeled, data-sovereign **Document Intelligence & OCR Engine** that converts real-world Texas B2B documents and photos (capability statements, commercial RFQs, W-9s, utility bills, Texas contractor licenses, storefront/truck signage photos, competitor Map Pack screenshots, and agency PDF reports) into clean structured **Markdown**, **tables**, **JSON**, and **verified NAP (Name, Address, Phone, Website, Email, Texas Metro) entities** — synced directly into the TSBR Vector Brain (`agency-docs-intel` or isolated client `tenant-<slug>`).

## 2. Core Modes
1. **`doc-parse` (Structured Document Parsing):** Extracts clean reading-order Markdown, hierarchical headings, cell-level tables, and key business insights from PDFs, reports, invoices, and multi-column brochures.
2. **`ocr-text` (Precision Image & Screenshot OCR):** Extracts exact line-by-line text from screenshots, storefront signage, GBP verification letters, business cards, and scanned images.
3. **`nap-extract` (Texas B2B NAP & GBP Reinstatement Packet):** Extracts legal business name, Texas street address, metro corridor, phone, email, website, license/tax identifiers, and scores GBP reinstatement/verification evidence completeness (0–100).

## 3. Hybrid Architecture & Security
- **Edge Endpoint (`GET/POST /api/saas/doc-intel`):**
  - Accepts `fileDataUrl` (base64 image/PDF up to `6 MB`), `rawText` (up to `250 KB`), or SSRF-validated `https://` `fileUrl`.
  - Runs 3-tier pipeline: (1) Optional SSRF-validated `TSBR_OCR_WORKER_URL` REST worker, (2) Live **Direct Gemini Multimodal Vision** (`inlineData` supporting both images & PDFs) with **OpenRouter Vision** failover, (3) Deterministic Markdown/table parser + Texas B2B NAP/entity extractor.
  - Persists structured snapshots to `agency-docs-intel` or `tenant-<slug>` in the TSBR Vector Brain.
- **Optional Local Offline Worker (`scripts/tsbr-ocr-worker.ps1`):** Batch-processes local folders of PDFs/images offline or via `node cli/tsbr.mjs doc parse --file <path>` and syncs directly to TSBR Growth OS.
- **Full Platform Integration:**
  - `19th` command in `/api/saas/cli-exec` (`doc`) + `8th` catalog (`doc-modes`)
  - Official CLI (`tsbr doc parse|ocr|nap --file <path>`)
  - Webhooks (`doc.parsed` event + `ingest-doc` inbound workflow)
  - Admin Dashboard (`/app/admin` → **Doc Intelligence** `OCR` tab) with 1-click handoffs to **Provision Client**, **Audit `/app/`**, and **AI Creative Studio**.
