---
playbook_id: document-intelligence-ocr-sop
name: TSBR Document Intelligence, Structured OCR, Table Extraction & NAP Drift Audit SOP
triggers:
  - document parsing
  - ocr screenshot
  - pdf to markdown
  - docx xlsx pptx conversion
  - table extraction csv
  - gbp reinstatement packet
  - nap drift audit
target_phase: Discovery, Onboarding & Reinstatement
namespace: internal-sops
verification_checks:
  - Structured PDFs, Office docs (.docx/.xlsx/.pptx), and brochures parsed into reading-order Markdown with preserved tables and CSV
  - Extracted Texas B2B NAP fields validated (legal name, street address, Texas metro, phone, website/email, seals/licenses)
  - Optional Client NAP Drift Audit compares extracted NAP vs. canonical client record and flags MATCH/MISMATCH/MISSING
  - SSRF private-IP and cloud metadata blocking enforced on all remote document URLs
  - Parsed document snapshots persisted to agency-docs-intel or isolated tenant-<slug> Vector Brain namespace
---

# TSBR Document Intelligence, Structured OCR & NAP Drift Audit SOP (v2)

## 1. Purpose
Turn real-world unstructured documents (PDF capability statements, Word/Excel/PowerPoint files, W-9s, utility bills, Texas contractor licenses, storefront/truck signage photos, competitor Map Pack screenshots, and commercial RFQs) into structured Markdown, CSV tables, Word exports, JSON, and verified Texas B2B NAP records inside **TSBR Growth OS**.

## 2. Four Extraction Modes
- **`doc-parse`**: Full layout-aware document parsing into clean Markdown headings, bullet lists, LaTeX formulas, `[SEAL: ...]` markers, key-value pairs, and Markdown/JSON tables.
- **`ocr-text`**: Line-level OCR extraction compensating for skew, warp, glare, and screen photography, producing an indexed `ocrLines` array.
- **`nap-extract`**: Extracts canonical Name, Address, Phone, Email, Website, Texas Metro, Seals/Stamps, and License/EIN markers, scoring **GBP Verification & Reinstatement Packet Readiness (0–100)** (`+25` Legal Name, `+25` Texas Street Address, `+20` Local Phone, `+15` Website/Email, `+15` License/Seal/Utility/Signage Proof) AND running optional **Client NAP Drift Diff (`napDiff`)** (`nap-locked` 100%, `drift-detected` 60–99%, `critical-mismatch` <60%).
- **`table-extract`**: Isolates invoice grids, pricing matrices, and multi-page tables into Markdown, JSON row objects, and downloadable CSV (`tablesCsv`).

## 3. Interfaces & Automation
- **Edge Endpoint**: `GET/POST /api/saas/doc-intel` (live Gemini/OpenRouter multimodal vision + deterministic NAP/table/drift engine + optional `TSBR_OCR_WORKER_URL`).
- **Unified CLI Runner**: `POST /api/saas/cli-exec` (`command: "doc"`) + Catalog `catalog doc-modes`.
- **Official CLI, Office Converter & Batch Worker**: `.\scripts\tsbr.ps1 doc parse|ocr|nap|table --file <path>`, `scripts/extract-office-md.py`, and `.\scripts\tsbr-ocr-worker.ps1`.
- **Webhook Bus**: Outbound event `doc.parsed` + inbound workflow `ingest-doc`.
- **Admin Dashboard**: `/app/admin` → **Doc Intelligence (`OCR`)** with drag-and-drop upload, live NAP Drift Audit selector, Markdown/CSV/Word/JSON exports, and 1-click **Provision Client**, **Audit `/app/`**, and **Send to Creative Studio**.
