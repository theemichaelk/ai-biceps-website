---
name: tsbr-doc-intelligence
description: Extract structured Markdown, cell-level tables (+ CSV), precision screenshot/signage OCR, seals/stamps, Office docs (.docx/.xlsx/.pptx), verified Texas B2B NAP entities, and Client NAP Drift Audits using the TSBR Document Intelligence & OCR Engine.
---

# TSBR Document Intelligence & OCR Skill (v2)

Use this skill whenever parsing client or competitor PDFs/Office docs, extracting text from skewed/warped screenshots or storefront signage photos, auditing GBP verification/reinstatement packets, detecting client NAP drift, or ingesting unstructured documents into the **TSBR Vector Brain**.

## 4-Mode Selection Matrix (Choose the Right Mode First)

| Mode (`api` / `cli`) | Best For | Primary Output |
|---|---|---|
| `doc-parse` / `parse` | PDFs, `.docx`/`.xlsx`/`.pptx`, capability statements, proposals, multi-column brochures, SEO reports | Reading-order GitHub Markdown, headings, pipe tables, LaTeX formulas (`$...$`), `[SEAL: ...]` markers, key-value pairs |
| `ocr-text` / `ocr` | Competitor Map Pack screenshots, storefront signage, truck wraps, business cards, skewed/glare photos | Exact line-by-line OCR index (`ocrLines`) with semantic line classification (`address`, `contact-phone`, `seal-or-signature`) |
| `nap-extract` / `nap` | GBP verification letters, utility bills, commercial leases, W-9s, Texas contractor licenses | Canonical Texas NAP + Seals/Licenses + **GBP Readiness Score (0–100)** + optional **Client NAP Drift Diff (`napDiff`)** |
| `table-extract` / `table` | Commercial invoices, bid sheets, rate cards, pricing matrices, cross-page tables | Cell-accurate Markdown tables + JSON row arrays + downloadable **CSV (`tablesCsv`)** |

## Execution Workflows

### 1. Edge API & Admin Dashboard (`/app/admin` → `Doc Intelligence` `OCR`)
- **Endpoint:** `GET/POST /api/saas/doc-intel` (and `POST /api/saas/cli-exec` with `command: "doc"`).
- **Inputs:** Base64 `fileDataUrl` / `fileBase64`+`mimeType` (PNG, JPG, WEBP, PDF up to 6 MB), SSRF-validated `https://` `fileUrl`, or `rawText`.
- **Client NAP Drift Audit:** Pass `expectedNap: { businessName, phone, address, metro, website }` (or select an active client in `#doc-compare-client`) to get field-level `MATCH` / `MISMATCH` / `MISSING` flags and a `0–100%` Citation Consistency Score.
- **Exports & 1-Click Handoffs:** Export parsed results as **Markdown (`.md`)**, **Tables CSV (`.csv`)**, **Word (`.doc`)**, or **JSON**, and hand off directly to **Provision Client**, **15-Point Audit (`/app/`)**, or **AI Creative Studio**.

### 2. Official TSBR CLI & Zero-Dependency Office Converter (`.docx` / `.xlsx` / `.pptx`)
```powershell
.\scripts\tsbr.ps1 doc parse --file .\client-capability.pdf --client "Lone Star Industrial HVAC" --json
.\scripts\tsbr.ps1 doc parse --file .\proposal.docx --metro Dallas --json
.\scripts\tsbr.ps1 doc ocr --file .\storefront-sign.jpg --metro Houston --json
.\scripts\tsbr.ps1 doc nap --file .\utility-bill.png --client "Alamo Roofing" --expect-phone "(210) 555-0177" --json
.\scripts\tsbr.ps1 doc table --file .\commercial-invoice.pdf --json
```

### 3. Batch Folder Worker
```powershell
.\scripts\tsbr-ocr-worker.ps1 -InputPath .\client-docs -Mode doc-parse -Client "Lone Star Industrial HVAC" -Metro Houston
```

## Mandatory Security & Isolation Guardrails
1. **SSRF Protection:** Never pass private LAN, loopback, non-HTTPS, or cloud-metadata URLs (`169.254.169.254`, `127.0.0.1`, `10.x`, `192.168.x`) — `doc-intel.js` rejects them with HTTP `400`.
2. **Tenant Isolation:** Agency-wide competitive intelligence syncs to `agency-docs-intel`; client-private verification packets and proposals sync strictly to `tenant-<slug>`.
3. **Verification Check:** Confirm `gbpReadinessScore`, `tablesCount`, `napDiff` (if comparing), and `persistedToBrain: true` before citing extracted records in client audits.
