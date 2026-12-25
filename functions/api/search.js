/**
 * TSBR Semantic Search API (Cloudflare Pages Function).
 * Queries the TSBR Vector Brain on the PUBLIC namespace only (`public-site`),
 * with automatic fallback to the static public index (`/assets/data/search-index.json`).
 *
 * Security: NEVER queries `internal-sops` or `project-memory`.
 */

const PINECONE_API_VERSION = "2025-04";
const DEFAULT_PUBLIC_NAMESPACE = "public-site";

const SYNONYMS = {
  gbp: ["gmb", "google", "business", "profile", "maps", "mappack", "pack"],
  gmb: ["gbp", "google", "business", "profile", "maps", "mappack", "pack"],
  maps: ["gmb", "gbp", "mappack", "pack", "local", "ranking"],
  geo: ["ai", "overview", "overviews", "generative", "chatgpt", "perplexity", "entity"],
  aeo: ["ai", "overview", "overviews", "answer", "entity", "schema"],
  ai: ["geo", "overview", "overviews", "generative", "chatgpt", "perplexity"],
  dfw: ["arlington", "dallas", "fort", "worth", "plano", "frisco", "metroplex"],
  roi: ["case", "study", "results", "revenue", "leads", "rfq"],
  price: ["pricing", "cost", "retainer", "audit", "investment", "plan"],
  pricing: ["price", "cost", "retainer", "audit", "investment", "plan"],
  cost: ["pricing", "price", "retainer", "audit", "investment"],
  reviews: ["velocity", "reputation", "gmb", "gbp", "rating"],
};

export async function onRequestOptions() {
  return cors(new Response(null, { status: 204 }));
}

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const query = (url.searchParams.get("q") || url.searchParams.get("query") || "").trim();
  const topK = clampInt(url.searchParams.get("topK") || url.searchParams.get("limit"), 6, 1, 12);
  const category = (url.searchParams.get("category") || "").trim();
  const metro = (url.searchParams.get("metro") || "").trim();

  return handleSearch(context, { query, topK, category, metro });
}

export async function onRequestPost(context) {
  let body;
  try {
    body = await context.request.json();
  } catch {
    return cors(json({ ok: false, error: "Invalid JSON body" }, 400));
  }

  const query = String(body.query || body.q || "").trim();
  const topK = clampInt(body.topK || body.limit, 6, 1, 12);
  const category = String(body.category || "").trim();
  const metro = String(body.metro || "").trim();

  return handleSearch(context, { query, topK, category, metro });
}

async function handleSearch(context, { query, topK, category, metro }) {
  if (!query || query.length < 2) {
    return cors(json({ ok: true, source: "empty", query, count: 0, results: [] }));
  }
  if (query.length > 400) {
    return cors(json({ ok: false, error: "Query too long (max 400 chars)" }, 400));
  }

  const { env, request } = context;

  // 1. Try TSBR Vector Brain on public namespace
  if (env && env.PINECONE_API_KEY && env.PINECONE_INDEX_HOST) {
    try {
      const vectorHits = await queryPineconePublic(env, { query, topK, category, metro });
      if (vectorHits.length > 0) {
        return cors(
          json({
            ok: true,
            source: "tsbr-vector",
            query,
            count: vectorHits.length,
            results: vectorHits,
          })
        );
      }
    } catch (err) {
      console.error("TSBR vector search failed, falling back to local index:", err);
    }
  }

  // 2. Fallback to static public search-index.json served from Pages ASSETS
  const localItems = await loadLocalIndex(env, request.url);
  const scored = scoreLocalItems(localItems, { query, topK, category, metro });

  return cors(
    json({
      ok: true,
      source: "local-index",
      query,
      count: scored.length,
      results: scored,
    })
  );
}

export async function queryPineconePublic(env, { query, topK = 6, category = "", metro = "" }) {
  const host = String(env.PINECONE_INDEX_HOST)
    .trim()
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "");
  // Strict safety guard: enforce public namespace only
  const configuredNs = String(env.PINECONE_PUBLIC_NAMESPACE || DEFAULT_PUBLIC_NAMESPACE).trim();
  const namespace =
    configuredNs && configuredNs !== "internal-sops" && configuredNs !== "project-memory"
      ? configuredNs
      : DEFAULT_PUBLIC_NAMESPACE;

  const filter = {};
  if (category) filter.category = { $eq: category };
  if (metro) filter.metro = { $eq: metro };

  const queryObj = {
    inputs: { text: query },
    top_k: Math.min(24, Math.max(topK * 2, 10)),
  };
  if (Object.keys(filter).length > 0) {
    queryObj.filter = filter;
  }

  const endpoint = `https://${host}/records/namespaces/${encodeURIComponent(namespace)}/search`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Api-Key": env.PINECONE_API_KEY,
      "Content-Type": "application/json",
      "X-Pinecone-API-Version": PINECONE_API_VERSION,
    },
    body: JSON.stringify({ query: queryObj }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Pinecone HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }

  const payload = await res.json();
  const rawHits = (payload && payload.result && payload.result.hits) || [];

  const seen = new Set();
  const results = [];
  for (const hit of rawHits) {
    const fields = hit.fields || {};
    const url = String(fields.url || "").trim();
    const title = String(fields.title || url || "TSBR Page").trim();
    if (!url || fields.visibility === "private") continue;

    const dedupeKey = title.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    results.push({
      url,
      title,
      section: String(fields.section || "").trim(),
      category: String(fields.category || "core").trim(),
      metro: String(fields.metro || "Statewide").trim(),
      snippet: makeSnippet(String(fields.text || ""), 220),
      score: typeof hit._score === "number" ? Number(hit._score.toFixed(4)) : 0,
    });

    if (results.length >= topK) break;
  }

  return results;
}

export async function loadLocalIndex(env, requestUrl) {
  try {
    const assetUrl = new URL("/assets/data/search-index.json", requestUrl);
    const assetReq = new Request(assetUrl.toString(), { method: "GET" });
    const res =
      env && env.ASSETS && typeof env.ASSETS.fetch === "function"
        ? await env.ASSETS.fetch(assetReq)
        : await fetch(assetReq);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.items) ? data.items : [];
  } catch (err) {
    console.error("Failed to load local search-index.json:", err);
    return [];
  }
}

export function scoreLocalItems(items, { query, topK = 6, category = "", metro = "" }) {
  const qLower = query.toLowerCase();
  const rawTerms = qLower.match(/[a-z0-9]+/g) || [];
  const expandedTerms = new Set(rawTerms);
  for (const term of rawTerms) {
    if (SYNONYMS[term]) {
      for (const syn of SYNONYMS[term]) expandedTerms.add(syn);
    }
  }

  const scored = [];
  for (const item of items) {
    if (category && item.category !== category) continue;
    if (metro && item.metro !== metro) continue;

    const title = String(item.title || "");
    const desc = String(item.description || "");
    const text = String(item.text || "");
    const itemMetro = String(item.metro || "");
    const itemCat = String(item.category || "");

    const titleL = title.toLowerCase();
    const descL = desc.toLowerCase();
    const textL = text.toLowerCase();
    const metaL = `${itemMetro} ${itemCat}`.toLowerCase();

    let score = 0;
    if (titleL.includes(qLower)) score += 16;
    if (descL.includes(qLower)) score += 9;
    if (textL.includes(qLower)) score += 6;

    for (const term of rawTerms) {
      if (term.length < 2) continue;
      if (titleL.includes(term)) score += 5.5;
      if (metaL.includes(term)) score += 4.0;
      if (descL.includes(term)) score += 3.0;
      if (textL.includes(term)) score += 1.5;
    }

    for (const syn of expandedTerms) {
      if (rawTerms.includes(syn) || syn.length < 2) continue;
      if (titleL.includes(syn)) score += 2.0;
      if (metaL.includes(syn)) score += 1.5;
      if (textL.includes(syn)) score += 0.6;
    }

    if (score > 0) {
      scored.push({
        url: item.url,
        title,
        section: item.category === "faq" ? "FAQ" : item.metro || "TSBR",
        category: itemCat || "core",
        metro: itemMetro || "Statewide",
        snippet: makeSnippet(desc || text, 220),
        score: Number(Math.min(0.99, score / 30).toFixed(4)),
        _rawScore: score,
        _fullText: text,
      });
    }
  }

  scored.sort((a, b) => b._rawScore - a._rawScore);
  const seenTitles = new Set();
  const deduped = [];
  for (const item of scored) {
    const key = item.title.toLowerCase().trim();
    if (seenTitles.has(key)) continue;
    seenTitles.add(key);
    const { _rawScore, _fullText, ...clean } = item;
    deduped.push(clean);
    if (deduped.length >= topK) break;
  }
  return deduped;
}

function makeSnippet(text, maxLen = 220) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen).replace(/\s+\S*$/, "").replace(/[\s.,;:]+$/, "") + "...";
}

function clampInt(value, fallback, min, max) {
  const n = parseInt(String(value || ""), 10);
  if (Number.isNaN(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function cors(response) {
  const headers = new Headers(response.headers);
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type");
  return new Response(response.body, { status: response.status, headers });
}
