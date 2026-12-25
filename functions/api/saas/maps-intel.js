/**
 * TSBR Growth OS Map Pack Harvester & GBP Intelligence Engine (/api/saas/maps-intel)
 * - GET: Texas 7x7 corridor grid templates, worker readiness, and recent harvested intelligence
 * - POST action="grid-plan": Generate 7x7 / 5x5 / 3x3 geo-grid queries & local worker blueprint
 * - POST action="ingest": Parse CSV or JSON Maps exports, deduplicate, score 0-100 B2B prospects,
 *   detect Competitor Map Pack Spam, compute Top-3 benchmarks, and persist to TSBR Vector Brain
 * - POST action="analyze-gaps": Gemini/OpenRouter Top-3 Competitor & Category Gap Teardown
 * - POST action="start-job" | "job-status": SSRF-protected remote worker proxy (/api/v1/jobs)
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
import { generateUniversalLlmText, resolveEffectiveEnv } from "./_llm_router.js";

export const TEXAS_GRID_TEMPLATES = [
  {
    id: "houston",
    metro: "Houston",
    lat: 29.7604,
    lng: -95.3698,
    defaultRadiusKm: 18,
    corridors: ["Energy Corridor", "Ship Channel", "Northwest Industrial", "Katy / Westpark", "The Woodlands"],
  },
  {
    id: "dallas",
    metro: "Dallas",
    lat: 32.7767,
    lng: -96.797,
    defaultRadiusKm: 16,
    corridors: ["Stemmons Corridor", "Irving / Las Colinas", "Richardson Telecom", "Garland Industrial", "South Dallas Logistics"],
  },
  {
    id: "fort-worth",
    metro: "Fort Worth",
    lat: 32.7555,
    lng: -97.3308,
    defaultRadiusKm: 15,
    corridors: ["AllianceTexas", "Stockyards Industrial", "South Freeway", "Meacham / Saginaw", "West 7th Commercial"],
  },
  {
    id: "arlington-dfw",
    metro: "Arlington / DFW",
    lat: 32.7357,
    lng: -97.1081,
    defaultRadiusKm: 14,
    corridors: ["Great Southwest Industrial", "I-20 Commercial", "Grand Prairie Aerospace", "Mansfield Business Park", "DFW Airport South"],
  },
  {
    id: "austin",
    metro: "Austin",
    lat: 30.2672,
    lng: -97.7431,
    defaultRadiusKm: 15,
    corridors: ["North Burnet / Domain", "Southeast Industrial", "Round Rock Tech", "Cedar Park Commercial", "SH-130 Logistics"],
  },
  {
    id: "san-antonio",
    metro: "San Antonio",
    lat: 29.4241,
    lng: -98.4936,
    defaultRadiusKm: 16,
    corridors: ["I-35 Northeast Corridor", "Port San Antonio", "Schertz / Cibolo Industrial", "Loop 1604 Commercial", "New Braunfels"],
  },
  {
    id: "plano-frisco",
    metro: "Plano / Frisco",
    lat: 33.0198,
    lng: -96.6989,
    defaultRadiusKm: 12,
    corridors: ["Legacy West", "Frisco Rail District", "McKinney Industrial", "Allen Tech Park", "Carrollton Business"],
  },
  {
    id: "woodlands-katy",
    metro: "The Woodlands / Katy",
    lat: 30.1658,
    lng: -95.4613,
    defaultRadiusKm: 14,
    corridors: ["The Woodlands Town Center", "Conroe Park North", "Spring Cypress", "Katy Energy Park", "Tomball Industrial"],
  },
];

const SAMPLE_HARVEST_RECORDS = [
  {
    title: "Gulf Coast Commercial Mechanical & Chiller Systems",
    category: "HVAC contractor",
    categories: ["HVAC contractor", "Mechanical contractor", "Air conditioning repair service"],
    rating: 4.8,
    reviewCount: 142,
    phone: "(713) 555-0142",
    website: "https://gulfcoastmech.example",
    address: "11420 Katy Fwy Suite 300, Houston, TX 77043",
    emails: ["bids@gulfcoastmech.example"],
    claimed: true,
    hasHours: true,
    placeId: "ChIJ_TSBR_SAMPLE_01",
    cid: "1001001001",
  },
  {
    title: "Bayou Industrial Cooling & Sheet Metal",
    category: "HVAC contractor",
    categories: ["HVAC contractor"],
    rating: 3.9,
    reviewCount: 11,
    phone: "(713) 555-0188",
    website: "",
    address: "4820 Hempstead Rd, Houston, TX 77092",
    emails: [],
    claimed: false,
    hasHours: false,
    placeId: "ChIJ_TSBR_SAMPLE_02",
    cid: "1001001002",
  },
  {
    title: "Houston Best Commercial HVAC | 24/7 Chiller Repair | Industrial AC | Energy Corridor TX",
    category: "Air conditioning contractor",
    categories: ["Air conditioning contractor"],
    rating: 4.9,
    reviewCount: 68,
    phone: "(713) 555-0199",
    website: "https://houstonbesthvac.example",
    address: "800 Town and Country Blvd, Houston, TX 77024",
    emails: [],
    claimed: true,
    hasHours: true,
    placeId: "ChIJ_TSBR_SAMPLE_03",
    cid: "1001001003",
  },
  {
    title: "Westpark Commercial Refrigeration & Boilers",
    category: "Mechanical contractor",
    categories: ["Mechanical contractor", "HVAC contractor"],
    rating: 4.1,
    reviewCount: 17,
    phone: "(281) 555-0164",
    website: "https://westparkboilers.example",
    address: "6210 Westpark Dr, Houston, TX 77057",
    emails: ["service@westparkboilers.example"],
    claimed: false,
    hasHours: true,
    placeId: "ChIJ_TSBR_SAMPLE_04",
    cid: "1001001004",
  },
];

function isSafeRemoteWorkerUrl(raw) {
  return isSafeExternalUrl(raw, { allowHttp: true, allowLoopback: false }).ok;
}

function parseCsvText(csvText) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  const s = String(csvText || "").replace(/^\uFEFF/, "");

  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inQuotes) {
      if (ch === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && s[i + 1] === "\n") i++;
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell.length > 0)) rows.push(row);
  }
  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, ""));
  return rows.slice(1).map((cols) => {
    const obj = {};
    headers.forEach((h, idx) => {
      if (h) obj[h] = cols[idx] !== undefined ? cols[idx] : "";
    });
    return obj;
  });
}

function normalizeRecord(raw) {
  if (!raw || typeof raw !== "object") return null;
  const title = String(raw.title || raw.name || raw.business_name || raw.businessName || "").trim();
  if (!title) return null;

  const rating = Number(raw.review_rating ?? raw.rating ?? raw.stars ?? 0) || 0;
  const reviewCount = parseInt(String(raw.review_count ?? raw.reviews ?? raw.reviewCount ?? "0").replace(/[^0-9]/g, ""), 10) || 0;
  const website = String(raw.web_site || raw.website || raw.site || "").trim();
  const phone = String(raw.phone || raw.phone_number || raw.telephone || "").trim();
  const address = String(raw.address || raw.full_address || raw.complete_address || "").trim();
  const category = String(raw.category || raw.primary_category || (Array.isArray(raw.categories) ? raw.categories[0] : "") || "Commercial B2B").trim();
  const categories = Array.isArray(raw.categories)
    ? raw.categories.map((c) => String(c).trim()).filter(Boolean)
    : String(raw.categories || category)
        .split(/[|;,]/)
        .map((c) => c.trim())
        .filter(Boolean);

  let emails = [];
  if (Array.isArray(raw.emails)) emails = raw.emails.map((e) => String(e).trim()).filter(Boolean);
  else if (typeof raw.emails === "string" && raw.emails.trim()) {
    emails = raw.emails.split(/[;,|\s]+/).map((e) => e.trim()).filter((e) => e.includes("@"));
  } else if (typeof raw.email === "string" && raw.email.includes("@")) {
    emails = [raw.email.trim()];
  }

  const claimSignal = String(raw.claim_url || raw.claim_business || raw.status || "").toLowerCase();
  const claimed =
    raw.claimed === false ||
    String(raw.claimed).toLowerCase() === "false" ||
    claimSignal.includes("claim") ||
    claimSignal.includes("unclaimed")
      ? false
      : true;

  const hasHours =
    raw.hasHours === false || String(raw.hasHours).toLowerCase() === "false"
      ? false
      : Boolean(raw.open_hours || raw.hours || raw.working_hours || raw.hasHours);

  const placeId = String(raw.place_id || raw.placeId || "").trim();
  const cid = String(raw.cid || raw.data_id || "").trim();
  const lat = Number(raw.latitude ?? raw.lat ?? 0) || null;
  const lng = Number(raw.longitude ?? raw.lng ?? raw.lon ?? 0) || null;

  return {
    title,
    category,
    categories,
    rating: Number(rating.toFixed(1)),
    reviewCount,
    phone,
    website,
    address,
    emails,
    claimed,
    hasHours,
    placeId,
    cid,
    lat,
    lng,
  };
}

export function scoreAndAnalyzeHarvest(rawInput, { metro = "Houston", vertical = "Commercial B2B" } = {}) {
  let rawList = [];
  if (Array.isArray(rawInput)) {
    rawList = rawInput;
  } else if (typeof rawInput === "string") {
    const trimmed = rawInput.trim();
    if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
      try {
        const parsed = JSON.parse(trimmed);
        rawList = Array.isArray(parsed) ? parsed : Array.isArray(parsed.records) ? parsed.records : [parsed];
      } catch {
        // Try NDJSON
        rawList = trimmed
          .split(/\r?\n/)
          .map((line) => {
            try { return JSON.parse(line); } catch { return null; }
          })
          .filter(Boolean);
      }
    } else {
      rawList = parseCsvText(trimmed);
    }
  }

  // Deduplicate by Place ID -> CID -> normalized title+phone
  const seen = new Set();
  const deduped = [];
  let duplicatesRemoved = 0;

  for (const item of rawList) {
    const norm = normalizeRecord(item);
    if (!norm) continue;
    const key =
      norm.placeId ||
      norm.cid ||
      `${norm.title.toLowerCase().replace(/[^a-z0-9]/g, "")}|${norm.phone.replace(/[^0-9]/g, "")}`;
    if (seen.has(key)) {
      duplicatesRemoved++;
      continue;
    }
    seen.add(key);
    deduped.push(norm);
  }

  // Detect duplicate phones & addresses across distinct listings (spam signal)
  const phoneCounts = new Map();
  const addrCounts = new Map();
  for (const r of deduped) {
    const pNorm = r.phone.replace(/[^0-9]/g, "");
    const aNorm = r.address.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 40);
    if (pNorm.length >= 10) phoneCounts.set(pNorm, (phoneCounts.get(pNorm) || 0) + 1);
    if (aNorm.length >= 12) addrCounts.set(aNorm, (addrCounts.get(aNorm) || 0) + 1);
  }

  const scored = deduped.map((r) => {
    let opportunityScore = 0;
    const gaps = [];
    if (!r.claimed) {
      opportunityScore += 30;
      gaps.push("Unclaimed GBP");
    }
    if (!r.website) {
      opportunityScore += 25;
      gaps.push("Missing Website");
    }
    if (r.reviewCount < 25) {
      opportunityScore += 20;
      gaps.push(`Low Reviews (${r.reviewCount})`);
    }
    if (r.rating > 0 && r.rating < 4.3) {
      opportunityScore += 15;
      gaps.push(`Sub-4.3★ Rating (${r.rating})`);
    }
    if (!r.hasHours || !r.emails.length || !r.phone) {
      opportunityScore += 10;
      gaps.push("Incomplete NAP/Hours");
    }

    const spamReasons = [];
    const sepCount = (r.title.match(/[|\-—,/]/g) || []).length;
    if (r.title.length > 58 || sepCount >= 3) {
      spamReasons.push("Keyword-stuffed GBP title");
    }
    const pNorm = r.phone.replace(/[^0-9]/g, "");
    const aNorm = r.address.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 40);
    if (pNorm.length >= 10 && (phoneCounts.get(pNorm) || 0) > 1) {
      spamReasons.push("Duplicate phone across multiple listings");
    }
    if (aNorm.length >= 12 && (addrCounts.get(aNorm) || 0) > 1) {
      spamReasons.push("Shared address / potential virtual-office cluster");
    }

    const tier = opportunityScore >= 60 ? "hot" : opportunityScore >= 35 ? "warm" : "established";
    return {
      ...r,
      metro,
      vertical,
      opportunityScore,
      prospectTier: tier,
      gaps,
      spamSuspect: spamReasons.length > 0,
      spamReasons,
    };
  });

  scored.sort((a, b) => b.opportunityScore - a.opportunityScore);

  const topCompetitors = [...scored]
    .sort((a, b) => b.reviewCount * (b.rating || 1) - a.reviewCount * (a.rating || 1))
    .slice(0, 3);

  const categoryFreq = new Map();
  for (const r of scored) {
    for (const c of r.categories) {
      categoryFreq.set(c, (categoryFreq.get(c) || 0) + 1);
    }
  }
  const topCategories = Array.from(categoryFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name, count]) => ({ name, count }));

  const summary = {
    totalIngested: scored.length,
    duplicatesRemoved,
    hotProspects: scored.filter((r) => r.prospectTier === "hot").length,
    unclaimedCount: scored.filter((r) => !r.claimed).length,
    missingWebsiteCount: scored.filter((r) => !r.website).length,
    spamSuspectCount: scored.filter((r) => r.spamSuspect).length,
    avgRating: scored.length
      ? Number((scored.reduce((s, r) => s + (r.rating || 0), 0) / scored.length).toFixed(2))
      : 0,
    avgReviews: scored.length
      ? Math.round(scored.reduce((s, r) => s + r.reviewCount, 0) / scored.length)
      : 0,
  };

  return { summary, topCompetitors, topCategories, records: scored };
}

function buildGridPlan({ metro = "Houston", vertical = "Commercial HVAC", gridSize = 5, radiusKm = 16, extractEmails = true }) {
  const tpl =
    TEXAS_GRID_TEMPLATES.find(
      (t) =>
        t.id === String(metro).toLowerCase().replace(/[^a-z0-9]+/g, "-") ||
        t.metro.toLowerCase() === String(metro).toLowerCase()
    ) || TEXAS_GRID_TEMPLATES[0];

  const n = [3, 5, 7].includes(Number(gridSize)) ? Number(gridSize) : 5;
  const rKm = Math.max(2, Math.min(50, Number(radiusKm) || tpl.defaultRadiusKm));
  const degLat = rKm / 111.0;
  const degLng = rKm / (111.0 * Math.cos((tpl.lat * Math.PI) / 180));

  const points = [];
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      const fLat = n === 1 ? 0 : (row / (n - 1)) * 2 - 1;
      const fLng = n === 1 ? 0 : (col / (n - 1)) * 2 - 1;
      points.push({
        cell: `R${row + 1}C${col + 1}`,
        lat: Number((tpl.lat + fLat * degLat).toFixed(5)),
        lng: Number((tpl.lng + fLng * degLng).toFixed(5)),
      });
    }
  }

  const queries = tpl.corridors.map((c) => `${vertical} ${c} ${tpl.metro} TX`);
  queries.unshift(`${vertical} ${tpl.metro} TX`);

  const workerCommand =
    `.\\scripts\\tsbr-maps-worker.ps1 -Metro "${tpl.metro}" -Query "${vertical} ${tpl.metro} TX" -RadiusKm ${rKm} -Depth 2` +
    (extractEmails ? " -ExtractEmails" : "");

  return {
    metro: tpl.metro,
    vertical,
    center: { lat: tpl.lat, lng: tpl.lng },
    gridSize: `${n}x${n}`,
    cellCount: points.length,
    radiusKm: rKm,
    corridors: tpl.corridors,
    queries,
    points,
    workerCommand,
  };
}

export async function onRequestOptions(context = {}) {
  return cors(new Response(null, { status: 204 }), context.request);
}

export async function onRequestGet({ request, env }) {
  const auth = await requireSaasAuth(request, env);
  if (!auth.ok) return auth.response;

  const workerConfigured = Boolean(env && env.TSBR_MAPS_HARVESTER_URL && isSafeRemoteWorkerUrl(env.TSBR_MAPS_HARVESTER_URL));
  const recentHits = await queryPineconeNamespace(env, "agency-maps-intel", "TSBR Texas Map Pack harvest snapshot", 8);
  const sample = scoreAndAnalyzeHarvest(SAMPLE_HARVEST_RECORDS, {
    metro: "Houston",
    vertical: "Commercial HVAC & Mechanical",
  });

  return cors(
    json({
      ok: true,
      workerConfigured,
      templates: TEXAS_GRID_TEMPLATES,
      recentSnapshotsCount: recentHits.length,
      recentSnapshots: recentHits.map((h) => ({
        id: h.id,
        title: h.title,
        score: h.score,
        text: String(h.text || "").slice(0, 260),
      })),
      sampleDataset: sample,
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

  const action = String(body.action || "ingest").trim().toLowerCase();

  // 1. 7x7 / 5x5 / 3x3 Texas Geo-Grid Planner
  if (action === "grid-plan") {
    const plan = buildGridPlan({
      metro: body.metro || "Houston",
      vertical: body.vertical || "Commercial HVAC & Mechanical",
      gridSize: body.gridSize || 5,
      radiusKm: body.radiusKm || 16,
      extractEmails: body.extractEmails !== false,
    });
    return cors(json({ ok: true, action: "grid-plan", plan }));
  }

  // 2. CSV / JSON Export Ingest, Deduplication, Lead Scoring, Spam Detection & Vector Brain Persist
  if (action === "ingest") {
    const metro = String(body.metro || "Houston").trim();
    const vertical = String(body.vertical || "Commercial B2B").trim();
    const payload = body.records || body.csv || body.rawData || (body.useSample ? SAMPLE_HARVEST_RECORDS : null);
    if (!payload) {
      return cors(json({ ok: false, error: "Provide records array, csv string, rawData string, or useSample: true." }, 400));
    }

    const analysis = scoreAndAnalyzeHarvest(payload, { metro, vertical });
    if (!analysis.records.length) {
      return cors(json({ ok: false, error: "No valid business listings found in payload." }, 400));
    }

    const targetNs = body.tenantBusiness ? toTenantNamespace(body.tenantBusiness) : "agency-maps-intel";
    const batchId = `maps-${Date.now().toString(36)}`;
    const topNames = analysis.topCompetitors.map((c) => `${c.title} (${c.rating}★, ${c.reviewCount} rev)`).join("; ");
    const hotNames = analysis.records
      .filter((r) => r.prospectTier === "hot")
      .slice(0, 5)
      .map((r) => `${r.title} [score ${r.opportunityScore}]`)
      .join("; ");

    const persisted = await upsertPineconeTenantRecord(env, targetNs, {
      _id: `${batchId}:summary`,
      title: `${metro} ${vertical} Map Pack Harvest (${analysis.summary.totalIngested} listings)`,
      category: "maps-intel",
      url: "/app/admin.html",
      text: `TSBR Texas Map Pack harvest snapshot for ${metro} ${vertical}. Total=${analysis.summary.totalIngested}, HotProspects=${analysis.summary.hotProspects}, Unclaimed=${analysis.summary.unclaimedCount}, SpamSuspects=${analysis.summary.spamSuspectCount}, AvgRating=${analysis.summary.avgRating}, AvgReviews=${analysis.summary.avgReviews}. TopCompetitors: ${topNames}. HotLeads: ${hotNames}.`,
    });

    return cors(
      json({
        ok: true,
        action: "ingest",
        batchId,
        namespace: targetNs,
        persistedToBrain: persisted,
        metro,
        vertical,
        ...analysis,
      })
    );
  }

  // 3. Gemini / OpenRouter Top-3 Competitor & Spam Defense Gap Analysis
  if (action === "analyze-gaps") {
    const metro = String(body.metro || "Houston").trim();
    const vertical = String(body.vertical || "Commercial HVAC & Mechanical").trim();
    const clientName = String(body.businessName || "Target Texas B2B Client").trim();
    const analysis = scoreAndAnalyzeHarvest(body.records || body.csv || SAMPLE_HARVEST_RECORDS, { metro, vertical });
    const eff = resolveEffectiveEnv(env, request);

    const summaryPrompt = JSON.stringify(
      {
        clientName,
        metro,
        vertical,
        summary: analysis.summary,
        topCompetitors: analysis.topCompetitors.map((c) => ({
          title: c.title,
          category: c.category,
          rating: c.rating,
          reviewCount: c.reviewCount,
          spamSuspect: c.spamSuspect,
          spamReasons: c.spamReasons,
        })),
        topCategories: analysis.topCategories,
      },
      null,
      2
    );

    const llm = await generateUniversalLlmText(eff, {
      tier: "fast",
      maxOutputTokens: 540,
      temperature: 0.25,
      systemPrompt:
        "You are TSBR Map Pack Strategist. Analyze the harvested Google Maps competitor snapshot and return a concise, high-impact Texas B2B execution brief covering: (1) Primary & Secondary GBP Categories to match, (2) 90-Day Review Velocity Target, (3) Competitor Map Pack Spam Redressal Actions, and (4) Top Prospect/Conversion Opportunities.",
      userPrompt: summaryPrompt,
    });

    const fallbackBrief = `TSBR Map Pack Gap Brief — ${clientName} (${metro} · ${vertical}):
1. Category Lock: Target primary category "${(analysis.topCategories[0] && analysis.topCategories[0].name) || vertical}" plus top secondary categories (${analysis.topCategories.slice(1, 3).map((c) => c.name).join(", ") || "Mechanical contractor"}).
2. Review Benchmark: Market average is ${analysis.summary.avgRating}★ across ${analysis.summary.avgReviews} reviews; Top-3 leaders hold up to ${(analysis.topCompetitors[0] && analysis.topCompetitors[0].reviewCount) || 100}+ reviews.
3. Spam Defense: ${analysis.summary.spamSuspectCount} listing(s) flagged for potential title keyword stuffing or shared phone/address clusters — prepare Google Business Redressal evidence.
4. Prospect Pipeline: ${analysis.summary.hotProspects} hot prospects (${analysis.summary.unclaimedCount} unclaimed, ${analysis.summary.missingWebsiteCount} missing websites) ready for 15-Point Audit outreach.`;

    return cors(
      json({
        ok: true,
        action: "analyze-gaps",
        provider: llm.provider,
        model: llm.model,
        brief: llm.text || fallbackBrief,
        summary: analysis.summary,
        topCompetitors: analysis.topCompetitors,
        topCategories: analysis.topCategories,
      })
    );
  }

  // 4. Remote Harvester Worker Job Bridge (SSRF-Protected)
  if (action === "start-job" || action === "job-status") {
    const workerBase = String(body.workerUrl || (env && env.TSBR_MAPS_HARVESTER_URL) || "").trim().replace(/\/+$/, "");
    if (workerBase && !isSafeRemoteWorkerUrl(workerBase)) {
      return cors(
        json(
          { ok: false, error: "Unsafe workerUrl blocked (private IP, localhost, and cloud metadata hosts are disallowed)." },
          400
        )
      );
    }

    if (!workerBase) {
      const plan = buildGridPlan({
        metro: body.metro || "Houston",
        vertical: body.vertical || "Commercial HVAC",
        gridSize: body.gridSize || 5,
      });
      return cors(
        json({
          ok: true,
          mode: "local-worker-blueprint",
          workerConfigured: false,
          message: "No remote TSBR_MAPS_HARVESTER_URL configured yet. Run the local Docker worker command below and ingest the CSV/JSON directly into TSBR Growth OS.",
          plan,
        })
      );
    }

    if (action === "start-job") {
      const queries = Array.isArray(body.queries) && body.queries.length
        ? body.queries
        : [`${body.vertical || "Commercial HVAC"} ${body.metro || "Houston"} TX`];
      try {
        const resp = await safeFetchExternal(
          `${workerBase}/api/v1/jobs`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({
              name: body.jobName || `tsbr-${Date.now().toString(36)}`,
              keywords: queries,
              lang: "en",
              depth: Math.min(5, Math.max(1, Number(body.depth) || 1)),
              email: Boolean(body.extractEmails),
              max_time: Math.min(600, Math.max(30, Number(body.maxTime) || 180)),
            }),
          },
          { allowHttp: true, allowLoopback: false }
        );
        const data = await resp.json().catch(() => ({}));
        return cors(json({ ok: resp.ok, mode: "remote-worker", httpStatus: resp.status, job: data }, resp.ok ? 200 : 502));
      } catch (err) {
        return cors(json({ ok: false, error: `Remote harvester unreachable: ${err && err.message ? err.message : "network error"}` }, 502));
      }
    }

    const jobId = String(body.jobId || "").trim();
    if (!jobId) return cors(json({ ok: false, error: "jobId is required for job-status." }, 400));
    try {
      const resp = await safeFetchExternal(
        `${workerBase}/api/v1/jobs/${encodeURIComponent(jobId)}`,
        {
          headers: { Accept: "application/json" },
        },
        { allowHttp: true, allowLoopback: false }
      );
      const data = await resp.json().catch(() => ({}));
      return cors(json({ ok: resp.ok, mode: "remote-worker", jobId, status: data }, resp.ok ? 200 : 502));
    } catch (err) {
      return cors(json({ ok: false, error: `Job status lookup failed: ${err && err.message ? err.message : "network error"}` }, 502));
    }
  }

  return cors(json({ ok: false, error: `Unknown maps-intel action '${action}'.` }, 400));
}
