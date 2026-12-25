/**
 * TSBR Growth OS Document Intelligence & OCR Engine v2 (/api/saas/doc-intel)
 * - GET: Supported 4 modes (doc-parse, ocr-text, nap-extract, table-extract), accepted MIME types,
 *        worker status, recent snapshots in `agency-docs-intel`, and rich sample parsed B2B doc.
 * - POST: Parse uploaded PDFs/images/Office text (base64 data URLs), remote HTTPS docs (SSRF-guarded),
 *         or pasted text into reading-order Markdown, cell-level tables (+ CSV), key-value pairs,
 *         seal/stamp/license markers, line-level OCR index, Texas B2B NAP + 0-100 GBP Readiness,
 *         and optional Client NAP Drift Diff (`expectedNap` -> `napDiff` + `consistencyScore`),
 *         then persist to `agency-docs-intel` or isolated client `tenant-<slug>` in TSBR Vector Brain.
 */

import {
  cors,
  isSafeExternalUrl,
  json,
  queryPineconeNamespace,
  requireSaasAuth,
  safeFetchExternal,
  toTenantNamespace,
  upsertPineconeTenantRecord,
} from "./_auth.js";
import { resolveEffectiveEnv } from "./_llm_router.js";

export const DOC_INTEL_MODES = [
  {
    id: "doc-parse",
    label: "Structured Document Parse (Markdown + Tables + Layout)",
    description: "Converts PDFs, Word/Excel/PowerPoint docs, capability statements, RFQs, and multi-column SEO reports into clean reading-order Markdown, cell-level tables, LaTeX formulas, and key-value records.",
    bestFor: ["Capability Statements", "Commercial RFQs", "Agency Audit PDFs", "Office Docs & Brochures"],
  },
  {
    id: "ocr-text",
    label: "Precision Screenshot & Signage OCR",
    description: "Extracts exact line-by-line strings from skewed/warped photos, screen captures, competitor Map Pack screenshots, storefront signage, truck wraps, business cards, and scanned letters.",
    bestFor: ["Map Pack Screenshots", "Storefront Signage", "Truck Wraps", "Business Cards & Scans"],
  },
  {
    id: "nap-extract",
    label: "Texas B2B NAP, Seal & GBP Reinstatement Audit",
    description: "Extracts canonical Name, Address, Phone, Website, Email, Texas Metro, Seals/Stamps, and License/EIN markers, scores GBP reinstatement readiness 0-100, and detects NAP drift vs. client record.",
    bestFor: ["GBP Verification Letters", "Utility Bills & Leases", "Texas Contractor Licenses", "W-9 / Tax Docs"],
  },
  {
    id: "table-extract",
    label: "Invoice, Pricing & Matrix Table Extractor (CSV + JSON)",
    description: "Isolates complex or cross-page tables from invoices, bid sheets, commercial rate cards, and competitor grids into clean Markdown, JSON row arrays, and downloadable CSV.",
    bestFor: ["Commercial Invoices", "Bid Sheets & Rate Cards", "Competitor Matrices", "Citation Spreadsheets"],
  },
];

const SUPPORTED_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "application/pdf",
  "text/plain",
  "text/markdown",
  "text/csv",
  "text/html",
]);

const TEXAS_METROS = [
  { name: "Houston", patterns: [/\bhouston\b/i, /\bkaty\b/i, /\bwoodlands\b/i, /\bsugar land\b/i, /\bpasadena\b/i, /\b770\d{2}\b/, /\b773\d{2}\b/, /\b774\d{2}\b/] },
  { name: "Dallas", patterns: [/\bdallas\b/i, /\birving\b/i, /\bgarland\b/i, /\brichardson\b/i, /\b752\d{2}\b/, /\b750\d{2}\b/] },
  { name: "Fort Worth", patterns: [/\bfort worth\b/i, /\bsaginaw\b/i, /\balliance\b/i, /\b761\d{2}\b/] },
  { name: "Arlington / DFW", patterns: [/\barlington\b/i, /\bgrand prairie\b/i, /\bmansfield\b/i, /\b760\d{2}\b/] },
  { name: "Austin", patterns: [/\baustin\b/i, /\bround rock\b/i, /\bcedar park\b/i, /\bgeorgetown\b/i, /\b787\d{2}\b/, /\b786\d{2}\b/] },
  { name: "San Antonio", patterns: [/\bsan antonio\b/i, /\bschertz\b/i, /\bnew braunfels\b/i, /\b782\d{2}\b/] },
  { name: "Plano / Frisco", patterns: [/\bplano\b/i, /\bfrisco\b/i, /\bmckinney\b/i, /\ballen\b/i] },
  { name: "The Woodlands / Katy", patterns: [/\bthe woodlands\b/i, /\bconroe\b/i, /\btomball\b/i] },
];

export const SAMPLE_B2B_DOCUMENT = `# Brazos Industrial HVAC & Mechanical Services LLC
Texas Commercial Mechanical Capability Statement & GBP Verification Packet

**Legal Entity:** Brazos Industrial HVAC & Mechanical Services LLC
**Physical Office:** 11480 Katy Fwy, Suite 240, Houston, TX 77043
**Primary Phone:** (713) 555-0194
**Dispatch Email:** estimating@brazosmechanical.example
**Website:** https://brazosmechanical.example
**TDLR License:** TACLA-0084921C | Insured $5M Commercial GL
**Official Seal:** [SEAL: Texas Department of Licensing & Regulation — Active Commercial Contractor]

## Core Texas B2B Commercial Capabilities
| Service Line | Target Facilities | Coverage Corridor | Avg Response SLA |
|---|---|---|---|
| Industrial Chiller Retrofits | Plants, Data Centers, Hospitals | Houston Energy Corridor & Ship Channel | 2 Hours |
| Commercial RTU Maintenance | Warehouses & Office Parks | Katy, Westpark & Northwest Industrial | Same Day |
| Process Cooling & Piping | Petrochemical & Manufacturing | Gulf Coast & Statewide Texas | 24/7 Emergency |

## GBP Reinstatement & Citation Verification Notes
- Permanent illuminated exterior signage verified on Katy Fwy suite facade
- Commercial electric utility bill & Texas Secretary of State filing match exact NAP
- Service fleet of 14 lettered commercial trucks operating across Greater Houston`;

export function isSafeDocUrl(rawUrl) {
  return isSafeExternalUrl(rawUrl, { allowHttp: false, allowLoopback: false }).ok;
}

function parseDataUrl(dataUrl) {
  const s = String(dataUrl || "").trim();
  const m = s.match(/^data:([^;,\s]+);base64,([A-Za-z0-9+/=\r\n]+)$/);
  if (!m) return null;
  const mimeType = m[1].toLowerCase().trim();
  const base64 = m[2].replace(/\s+/g, "");
  return { mimeType, base64 };
}

function csvCell(v) {
  return `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
}

function extractMarkdownTables(md) {
  const lines = String(md || "").split(/\r?\n/);
  const tables = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    if (line.startsWith("|") && i + 1 < lines.length && /^\|\s*[-:]+/.test(lines[i + 1].trim())) {
      const headers = line
        .split("|")
        .slice(1, -1)
        .map((c) => c.trim());
      const rows = [];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        const cols = lines[i]
          .trim()
          .split("|")
          .slice(1, -1)
          .map((c) => c.trim());
        if (cols.length) rows.push(cols);
        i++;
      }
      const csv = [headers.map(csvCell).join(","), ...rows.map((r) => r.map(csvCell).join(","))].join("\r\n");
      const objects = rows.map((r) => {
        const obj = {};
        headers.forEach((h, idx) => {
          obj[h || `col_${idx + 1}`] = r[idx] || "";
        });
        return obj;
      });
      tables.push({ headers, rows, objects, rowCount: rows.length, csv });
      continue;
    }
    i++;
  }
  return tables;
}

function extractKeyValues(raw) {
  const pairs = [];
  const seen = new Set();
  for (const line of String(raw || "").split(/\r?\n/)) {
    const cleaned = line.replace(/^\s*[-*•>\s]+/, "").replace(/\*\*/g, "").trim();
    if (!cleaned || cleaned.startsWith("#") || cleaned.startsWith("|")) continue;
    const m = cleaned.match(/^([A-Za-z][A-Za-z0-9\s/&.#-]{1,36}):\s+(.{2,160})$/);
    if (m) {
      const key = m[1].trim();
      const val = m[2].trim();
      const kNorm = key.toLowerCase();
      if (!seen.has(kNorm) && !/^https?$/i.test(key)) {
        seen.add(kNorm);
        pairs.push({ key, value: val });
      }
    }
  }
  return pairs.slice(0, 20);
}

function classifyOcrLine(text) {
  if (/^#{1,4}\s/.test(text)) return "heading";
  if (/^\|.+\|$/.test(text)) return "table-row";
  if (/\[\s*(?:SEAL|STAMP|SIGNATURE)\s*:/i.test(text)) return "seal-or-signature";
  if (/(?:\(\d{3}\)|\d{3})[\s.-]?\d{3}[\s.-]?\d{4}/.test(text)) return "contact-phone";
  if (/@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(text) || /https?:\/\//i.test(text)) return "digital-entity";
  if (/\b\d{2,6}\s+[A-Za-z0-9.\s]+?(?:St|Rd|Ave|Blvd|Dr|Fwy|Pkwy|Ln|Ct|Hwy)\b/i.test(text)) return "address";
  return "text";
}

function normalizePhoneDigits(p) {
  const d = String(p || "").replace(/[^0-9]/g, "");
  return d.length === 11 && d.startsWith("1") ? d.slice(1) : d;
}

function normalizeTextToken(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/\b(llc|inc|corp|co|ltd|services|company)\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function compareNapAgainstExpected(extractedNap, expectedNap) {
  if (!expectedNap || typeof expectedNap !== "object") return null;
  const fields = [];
  let scored = 0;
  let total = 0;

  const checkField = (field, label, actual, expected, comparator) => {
    const exp = String(expected || "").trim();
    if (!exp) return;
    total++;
    const act = String(actual || "").trim();
    if (!act) {
      fields.push({ field, label, expected: exp, actual: "", status: "missing" });
      return;
    }
    const matched = comparator(act, exp);
    if (matched) scored++;
    fields.push({ field, label, expected: exp, actual: act, status: matched ? "match" : "mismatch" });
  };

  checkField("businessName", "Legal Business Name", extractedNap.businessName, expectedNap.businessName, (a, e) => {
    const na = normalizeTextToken(a);
    const ne = normalizeTextToken(e);
    return na === ne || na.includes(ne) || ne.includes(na);
  });
  checkField("phone", "Primary Phone", extractedNap.phone, expectedNap.phone, (a, e) => {
    const da = normalizePhoneDigits(a);
    const de = normalizePhoneDigits(e);
    return Boolean(da && de && da === de);
  });
  checkField("address", "Physical Address", extractedNap.address, expectedNap.address, (a, e) => {
    const na = normalizeTextToken(a);
    const ne = normalizeTextToken(e);
    const numA = (a.match(/\b\d{2,6}\b/) || [""])[0];
    const numE = (e.match(/\b\d{2,6}\b/) || [""])[0];
    return na === ne || (numA && numA === numE && (na.includes(ne.slice(0, 12)) || ne.includes(na.slice(0, 12))));
  });
  checkField("metro", "Texas Metro", extractedNap.metro, expectedNap.metro, (a, e) =>
    a.toLowerCase().includes(e.toLowerCase()) || e.toLowerCase().includes(a.toLowerCase())
  );
  checkField("website", "Website Domain", extractedNap.website, expectedNap.website, (a, e) => {
    const hostA = a.replace(/^https?:\/\/(www\.)?/i, "").split("/")[0].toLowerCase();
    const hostE = e.replace(/^https?:\/\/(www\.)?/i, "").split("/")[0].toLowerCase();
    return Boolean(hostA && hostE && hostA === hostE);
  });

  if (!total) return null;
  const consistencyScore = Math.round((scored / total) * 100);
  const mismatches = fields.filter((f) => f.status !== "match");
  return {
    consistencyScore,
    status: consistencyScore === 100 ? "nap-locked" : consistencyScore >= 60 ? "drift-detected" : "critical-mismatch",
    checkedCount: total,
    matchedCount: scored,
    mismatchCount: mismatches.length,
    fields,
  };
}

export function extractTexasNapAndEntities(text, fallbackMetro = "", expectedNap = null) {
  const raw = String(text || "");
  const rawLines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const cleanLines = rawLines
    .map((l) => l.replace(/^[#*\-\s>]+/, "").replace(/\*\*/g, "").trim())
    .filter(Boolean);

  // Business Name detection
  let businessName = "";
  const explicitBiz = raw.match(/(?:Legal Entity|Business Name|Company|Organization|Entity Name)\s*:\s*([^\r\n|]+)/i);
  if (explicitBiz) {
    businessName = explicitBiz[1].replace(/\*\*/g, "").trim();
  } else {
    const corpLine = cleanLines.find((l) => /\b(LLC|Inc\.?|Corp\.?|Co\.?|Services|Mechanical|Roofing|Logistics|HVAC|Construction|Enterprises|Industrial|Group)\b/i.test(l) && l.length <= 90);
    businessName = (corpLine || cleanLines[0] || "Texas B2B Business").slice(0, 90);
  }

  // Phone numbers
  const phoneMatches = raw.match(/(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]?\d{3}[\s.-]?\d{4}/g) || [];
  const phones = Array.from(new Set(phoneMatches.map((p) => p.trim()))).slice(0, 5);

  // Emails
  const emailMatches = raw.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
  const emails = Array.from(new Set(emailMatches.map((e) => e.toLowerCase()))).slice(0, 5);

  // Websites
  const urlMatches = raw.match(/https?:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:\/[^\s),\]"]*)?/gi) || [];
  const websites = Array.from(new Set(urlMatches.map((u) => u.replace(/[.,;]+$/, "")))).slice(0, 5);

  // Physical Street Address (Texas / US format)
  let address = "";
  const explicitAddr = raw.match(/(?:Physical Office|Address|Location|Street|Headquarters)\s*:\s*([^\r\n|]+)/i);
  if (explicitAddr) {
    address = explicitAddr[1].replace(/\*\*/g, "").trim();
  } else {
    const addrMatch = raw.match(/\b\d{2,6}\s+[A-Za-z0-9.\s]+?(?:St|Street|Rd|Road|Ave|Avenue|Blvd|Boulevard|Dr|Drive|Fwy|Freeway|Pkwy|Parkway|Ln|Lane|Ct|Court|Hwy|Highway|Way|Loop|Circle)\b[^\r\n]{0,45}?(?:,\s*[A-Za-z\s]+,\s*TX(?:\s+\d{5})?)?/i);
    if (addrMatch) address = addrMatch[0].trim();
  }

  // Texas Metro Detection
  let metro = fallbackMetro || "";
  if (!metro) {
    for (const m of TEXAS_METROS) {
      if (m.patterns.some((re) => re.test(raw))) {
        metro = m.name;
        break;
      }
    }
  }
  if (!metro && /\bTX\b|\bTexas\b/i.test(raw)) metro = "Statewide Texas";

  // License, Seal, Stamp, Signature & Reinstatement Evidence Signals
  const licenseMatches = raw.match(/\b(?:TACLA|TECL|TACL|M-\d{4,}|EIN|TDLR|License\s*#?)\s*[:#-]?\s*[A-Z0-9-]{4,18}\b/gi) || [];
  const licenses = Array.from(new Set(licenseMatches.map((x) => x.trim()))).slice(0, 6);
  const sealMatches = raw.match(/\[\s*(?:SEAL|STAMP|SIGNATURE)\s*:\s*([^\]]+)\]/gi) || [];
  const sealsAndCerts = Array.from(
    new Set([
      ...sealMatches.map((s) => s.replace(/^\[|\]$/g, "").trim()),
      ...licenses,
    ])
  ).slice(0, 8);

  const evidenceSignals = [];
  if (licenses.length) evidenceSignals.push("State License / Tax Identifier");
  if (sealMatches.length) evidenceSignals.push("Official Seal / Stamp Verified");
  if (/signage|storefront|facade|fleet|truck|vehicle wrap/i.test(raw)) evidenceSignals.push("Physical Signage / Fleet Evidence");
  if (/utility bill|electric|water bill|lease|secretary of state|w-9|insured/i.test(raw)) evidenceSignals.push("Utility / Legal Registration Proof");
  if (metro) evidenceSignals.push(`Texas Metro Match (${metro})`);

  // Headings, Tables, Key-Value Pairs, Formulas & Line Index
  const headings = rawLines
    .filter((l) => /^#{1,4}\s+/.test(l))
    .map((l) => l.replace(/^#{1,4}\s+/, ""));
  const tables = extractMarkdownTables(raw);
  const keyValues = extractKeyValues(raw);
  const formulas = Array.from(new Set((raw.match(/\$\$[^$]+\$\$|\$[^$\r\n]{2,80}\$/g) || []).map((f) => f.trim()))).slice(0, 10);
  const ocrLines = rawLines.slice(0, 80).map((line, idx) => ({
    lineNo: idx + 1,
    kind: classifyOcrLine(line),
    text: line,
  }));

  // GBP Verification & Reinstatement Packet Readiness Score (0-100)
  let gbpReadinessScore = 0;
  const missingFields = [];
  if (businessName && businessName !== "Texas B2B Business") gbpReadinessScore += 25;
  else missingFields.push("Canonical Legal Business Name");
  if (address) gbpReadinessScore += 25;
  else missingFields.push("Physical Texas Street Address");
  if (phones.length) gbpReadinessScore += 20;
  else missingFields.push("Primary Local Phone Number");
  if (websites.length || emails.length) gbpReadinessScore += 15;
  else missingFields.push("Website URL or Business Email");
  if (evidenceSignals.length) gbpReadinessScore += 15;
  else missingFields.push("License / Seal / Utility / Signage Proof");

  const nap = {
    businessName,
    address,
    metro: metro || "Houston",
    phone: phones[0] || "",
    phones,
    email: emails[0] || "",
    emails,
    website: websites[0] || "",
    websites,
    licenses,
    sealsAndCerts,
  };

  const napDiff = compareNapAgainstExpected(nap, expectedNap);

  return {
    nap,
    napDiff,
    gbpReadinessScore,
    gbpReadinessTier: gbpReadinessScore >= 80 ? "reinstatement-ready" : gbpReadinessScore >= 50 ? "partial-packet" : "needs-evidence",
    evidenceSignals,
    missingFields,
    keyValues,
    formulas,
    ocrLines,
    tablesCsv: tables.map((t) => t.csv).join("\r\n\r\n"),
    structure: {
      headingsCount: headings.length,
      headings: headings.slice(0, 14),
      tablesCount: tables.length,
      tables: tables.slice(0, 8),
      keyValueCount: keyValues.length,
      sealsCount: sealsAndCerts.length,
      formulaCount: formulas.length,
      lineCount: cleanLines.length,
      wordCount: raw.trim() ? raw.trim().split(/\s+/).length : 0,
    },
  };
}

function buildVisionSystemPrompt(mode) {
  if (mode === "ocr-text") {
    return "You are TSBR Precision OCR Engine. Compensate for skew, perspective warp, glare, screen moire, and low contrast. Extract EVERY visible text string from the provided image or scan in exact top-to-bottom reading order. Preserve line breaks, phone numbers, addresses, URLs, license numbers, signage copy, stamps/seals (annotate stamps as `[SEAL: ...]`), and small print verbatim. Return clean plain Markdown with zero commentary.";
  }
  if (mode === "nap-extract") {
    return "You are TSBR Texas B2B NAP, Seal & GBP Reinstatement Extractor. Read the provided document, license, utility bill, lease, or storefront photo carefully (handling skew/glare) and output clean Markdown with explicit labeled lines: `**Legal Entity:**`, `**Physical Office:**`, `**Primary Phone:**`, `**Dispatch Email:**`, `**Website:**`, `**License:**`, `**Official Seal:** [SEAL: ...]` (if any stamp/seal/signature is visible), followed by any service tables and verification proof notes in reading order.";
  }
  if (mode === "table-extract") {
    return "You are TSBR Structured Table Extractor. Locate every table, invoice line-item grid, pricing matrix, or chart data series in the document (merging cross-page tables cleanly). Render every table as a crisp GitHub-Flavored Markdown pipe table (`| Col 1 | Col 2 | ... |`) with exact numeric values and headers, preceded by a short `# Heading` identifying the document and any key totals as `**Key:** Value` lines.";
  }
  return "You are TSBR Document Intelligence Parser. Convert the provided PDF or document image (handling multi-column layouts, skew, warping, and scans) into crisp, reading-order GitHub-Flavored Markdown. Preserve hierarchical `#`/`##` headings, bullet lists, key-value metadata, mathematical formulas in LaTeX (`$...$`), visible stamps/seals as `[SEAL: ...]`, charts as Markdown tables, and every table as a cell-accurate pipe table (`| Col | ... |`). Never omit numbers, addresses, or phone numbers.";
}

async function runGeminiMultimodalParse(env, { mimeType, base64, mode, fileName }) {
  if (!env || !env.GEMINI_API_KEY) return null;
  const model = String(env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
  const prompt = `${buildVisionSystemPrompt(mode)}\n\nSource File: ${fileName || "uploaded-document"}`;
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                { text: prompt },
                { inlineData: { mimeType, data: base64 } },
              ],
            },
          ],
          generationConfig: { temperature: 0.1, maxOutputTokens: 2800 },
        }),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const parts = (data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
    const txt = parts.map((p) => (p && p.text) || "").join("\n").trim();
    return txt ? { provider: "gemini-vision", model, markdown: txt } : null;
  } catch {
    return null;
  }
}

async function runOpenRouterVisionParse(env, { mimeType, base64, mode, fileName }) {
  if (!env || !env.OPENROUTER_API_KEY || !mimeType.startsWith("image/")) return null;
  const model = String(env.OPENROUTER_MODEL || "google/gemini-4-neon").trim();
  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
        "HTTP-Referer": "https://tsbr-enterprises.pages.dev",
        "X-Title": "TSBR Growth OS Document Intelligence",
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        max_tokens: 2400,
        messages: [
          { role: "system", content: buildVisionSystemPrompt(mode) },
          {
            role: "user",
            content: [
              { type: "text", text: `Parse this document (${fileName || "uploaded-image"}) accurately:` },
              { type: "image_url", image_url: { url: `data:${mimeType};base64,${base64}` } },
            ],
          },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const txt = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    return typeof txt === "string" && txt.trim() ? { provider: "openrouter-vision", model, markdown: txt.trim() } : null;
  } catch {
    return null;
  }
}

async function runOptionalOcrWorker(env, payload) {
  const workerUrl = String((env && env.TSBR_OCR_WORKER_URL) || "").trim();
  if (!workerUrl || !isSafeDocUrl(workerUrl)) return null;
  try {
    const res = await fetch(`${workerUrl.replace(/\/+$/, "")}/v1/parse`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const md = String(data.markdown || data.text || "").trim();
    return md ? { provider: "tsbr-ocr-worker", model: data.model || "local-ocr-worker", markdown: md } : null;
  } catch {
    return null;
  }
}

export async function onRequestOptions(context = {}) {
  return cors(new Response(null, { status: 204 }), context.request);
}

export async function onRequestGet({ request, env }) {
  const auth = await requireSaasAuth(request, env);
  if (!auth.ok) return auth.response;

  const workerConfigured = Boolean(env && env.TSBR_OCR_WORKER_URL && isSafeDocUrl(env.TSBR_OCR_WORKER_URL));
  const recentHits = await queryPineconeNamespace(env, "agency-docs-intel", "TSBR Document Intelligence parsed snapshot", 8);
  const sampleExtracted = extractTexasNapAndEntities(SAMPLE_B2B_DOCUMENT, "Houston");

  return cors(
    json({
      ok: true,
      engine: "TSBR Document Intelligence & OCR Engine v2",
      workerConfigured,
      modes: DOC_INTEL_MODES,
      acceptedMimeTypes: Array.from(SUPPORTED_MIMES),
      officeFormatsLocalCli: [".docx", ".xlsx", ".pptx", ".pdf", ".png", ".jpg", ".webp", ".txt", ".md", ".csv"],
      recentCount: recentHits.length,
      recentSnapshots: recentHits.map((h) => ({
        id: h.id,
        title: h.title,
        score: h.score,
        text: String(h.text || "").slice(0, 260),
      })),
      sampleResult: {
        fileName: "brazos-industrial-hvac-capability-statement.pdf",
        mode: "doc-parse",
        markdown: SAMPLE_B2B_DOCUMENT,
        ...sampleExtracted,
      },
    })
  );
}

export async function onRequestPost({ request, env }) {
  const auth = await requireSaasAuth(request, env);
  if (!auth.ok) return auth.response;

  let body;
  try {
    body = await request.json();
  } catch {
    return cors(json({ ok: false, error: "Invalid JSON body." }, 400));
  }

  const modeRaw = String(body.mode || "doc-parse").trim().toLowerCase();
  const modeAlias = { parse: "doc-parse", ocr: "ocr-text", nap: "nap-extract", table: "table-extract", tables: "table-extract" };
  const resolvedMode = modeAlias[modeRaw] || modeRaw;
  const mode = ["doc-parse", "ocr-text", "nap-extract", "table-extract"].includes(resolvedMode) ? resolvedMode : "doc-parse";
  const fileName = String(body.fileName || "tsbr-document").trim().slice(0, 140);
  const fallbackMetro = String(body.metro || "").trim();
  const expectedNap = body.expectedNap && typeof body.expectedNap === "object" ? body.expectedNap : null;
  const syncToBrain = body.syncToBrain !== false;
  const eff = resolveEffectiveEnv(env, request);

  let markdown = "";
  let provider = "tsbr-structured-parser";
  let model = "tsbr-doc-rules-v2";

  // 1. Validate optional remote fileUrl (strict SSRF protection)
  if (body.fileUrl) {
    if (!isSafeDocUrl(body.fileUrl)) {
      return cors(
        json(
          {
            ok: false,
            error: "Blocked unsafe fileUrl: only public HTTPS URLs are permitted (SSRF protection).",
          },
          400
        )
      );
    }
    try {
      const fRes = await safeFetchExternal(
        String(body.fileUrl),
        { headers: { "User-Agent": "TSBR-DocIntel/2.0" } },
        { allowHttp: false, allowLoopback: false }
      );
      if (!fRes.ok) {
        return cors(json({ ok: false, error: `Failed to fetch remote document (HTTP ${fRes.status}).` }, 400));
      }
      const ct = String(fRes.headers.get("content-type") || "text/plain").split(";")[0].toLowerCase().trim();
      if (ct.startsWith("text/") || ct === "application/json") {
        markdown = (await fRes.text()).slice(0, 250000);
      } else if (SUPPORTED_MIMES.has(ct)) {
        const buf = new Uint8Array(await fRes.arrayBuffer());
        if (buf.byteLength > 4.5 * 1024 * 1024) {
          return cors(json({ ok: false, error: "Remote file exceeds 4.5 MB Edge limit; use local tsbr-ocr-worker.ps1." }, 413));
        }
        let bin = "";
        for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
        body.fileBase64 = btoa(bin);
        body.mimeType = ct;
      } else {
        return cors(json({ ok: false, error: `Unsupported remote Content-Type: ${ct}` }, 400));
      }
    } catch (err) {
      return cors(json({ ok: false, error: `Remote document fetch error: ${err.message}` }, 400));
    }
  }

  // 2. Binary Image / PDF base64 parsing path
  let binMime = String(body.mimeType || "").toLowerCase().trim();
  let binBase64 = String(body.fileBase64 || "").replace(/\s+/g, "");
  if (body.fileDataUrl) {
    const parsedUrl = parseDataUrl(body.fileDataUrl);
    if (!parsedUrl) {
      return cors(json({ ok: false, error: "Invalid fileDataUrl format (expected base64 data URI)." }, 400));
    }
    binMime = parsedUrl.mimeType;
    binBase64 = parsedUrl.base64;
  }

  if (binBase64) {
    if (!SUPPORTED_MIMES.has(binMime)) {
      return cors(json({ ok: false, error: `Unsupported file MIME type "${binMime}". Supported: PNG, JPG, WEBP, PDF, TXT, MD, CSV, HTML.` }, 400));
    }
    if (binBase64.length > 6_500_000) {
      return cors(json({ ok: false, error: "Uploaded file exceeds 6 MB base64 limit. Use local scripts/tsbr-ocr-worker.ps1 for large multi-page PDFs." }, 413));
    }

    if (binMime.startsWith("text/")) {
      try {
        markdown = atob(binBase64).slice(0, 250000);
        provider = "tsbr-text-decoder";
      } catch {
        return cors(json({ ok: false, error: "Failed to decode base64 text payload." }, 400));
      }
    } else {
      const workerOut = await runOptionalOcrWorker(eff, { mode, fileName, mimeType: binMime, fileBase64: binBase64 });
      const visionOut =
        workerOut ||
        (await runGeminiMultimodalParse(eff, { mimeType: binMime, base64: binBase64, mode, fileName })) ||
        (await runOpenRouterVisionParse(eff, { mimeType: binMime, base64: binBase64, mode, fileName }));

      if (visionOut && visionOut.markdown) {
        markdown = visionOut.markdown;
        provider = visionOut.provider;
        model = visionOut.model;
      } else {
        return cors(
          json(
            {
              ok: false,
              error: "No live Vision/OCR provider returned text. Verify GEMINI_API_KEY, OPENROUTER_API_KEY, or TSBR_OCR_WORKER_URL.",
            },
            502
          )
        );
      }
    }
  } else if (!markdown) {
    if (body.rawText) {
      markdown = String(body.rawText).slice(0, 250000).trim();
    } else if (body.useSample) {
      markdown = SAMPLE_B2B_DOCUMENT;
      provider = "tsbr-sample-fixture";
    } else {
      return cors(json({ ok: false, error: "Provide fileDataUrl, fileBase64+mimeType, fileUrl, rawText, or useSample: true." }, 400));
    }
  }

  const extracted = extractTexasNapAndEntities(markdown, fallbackMetro, expectedNap);
  const targetNs = body.tenantBusiness ? toTenantNamespace(body.tenantBusiness) : "agency-docs-intel";
  const docId = `doc-${Date.now().toString(36)}`;

  let persistedToBrain = false;
  if (syncToBrain) {
    const diffSummary = extracted.napDiff
      ? ` NAPDrift=${extracted.napDiff.status} (${extracted.napDiff.consistencyScore}%).`
      : "";
    persistedToBrain = await upsertPineconeTenantRecord(env, targetNs, {
      _id: `${docId}:parsed`,
      title: `${extracted.nap.businessName} — ${fileName} (${mode})`,
      category: "doc-intel",
      url: "/app/admin.html",
      text: `TSBR Document Intelligence parsed snapshot (${mode}) for ${extracted.nap.businessName} (${extracted.nap.metro}). Address=${extracted.nap.address || "N/A"}, Phone=${extracted.nap.phone || "N/A"}, Website=${extracted.nap.website || "N/A"}, GBPReadiness=${extracted.gbpReadinessScore}/100, Tables=${extracted.structure.tablesCount}, Seals=${extracted.structure.sealsCount}.${diffSummary} Content: ${markdown.slice(0, 1400)}`,
    });
  }

  return cors(
    json({
      ok: true,
      docId,
      mode,
      fileName,
      provider,
      model,
      namespace: targetNs,
      persistedToBrain,
      markdown,
      ...extracted,
    })
  );
}
