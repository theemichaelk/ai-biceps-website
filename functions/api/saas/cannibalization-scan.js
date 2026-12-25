/**
 * TSBR Growth OS — Semantic Cannibalization Scanner (POST /api/saas/cannibalization-scan)
 * Uses TSBR Vector Brain cosine similarity (and deterministic TF-IDF cosine fallback)
 * to detect overlapping Texas metro or service pages competing for the same search intent.
 */

import { loadLocalIndex } from "../search.js";
import { cors, json, queryPineconeNamespace, requireSaasAuth } from "./_auth.js";

const STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "your", "are", "you", "our", "across",
  "into", "how", "what", "why", "who", "can", "will", "not", "but", "all", "more", "most",
  "about", "have", "has", "their", "they", "them", "when", "where", "which", "get", "see",
]);

export async function onRequestOptions(context = {}) {
  return cors(new Response(null, { status: 204 }), context.request);
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const auth = await requireSaasAuth(request, env);
  if (!auth.ok) return auth.response;

  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const scope = String(body.scope || "location").trim().toLowerCase();
  const threshold = Math.max(0.25, Math.min(0.95, Number(body.threshold ?? 0.52) || 0.52));

  const allItems = await loadLocalIndex(env, request.url);
  // Compare real pages (exclude FAQ fragments to prevent false positives on same page)
  let pages = allItems.filter((it) => it.category !== "faq" && it.url && !it.url.includes("#"));
  if (scope !== "all") {
    pages = pages.filter((it) => it.category === scope);
  }

  // Fallback sample if local index was empty in an isolated test
  if (pages.length < 2) {
    return cors(
      json({
        ok: true,
        source: "empty",
        scope,
        threshold,
        pagesScanned: pages.length,
        pairs: [],
      })
    );
  }

  let source = "tfidf-cosine";
  let pairs = [];

  // When Pinecone is configured, run real semantic vector neighbor scans across up to 8 pages
  if (env && env.PINECONE_API_KEY && env.PINECONE_INDEX_HOST) {
    try {
      const pubNs = String(env.PINECONE_PUBLIC_NAMESPACE || "public-site").trim();
      const samplePages = pages.slice(0, 8);
      const allowedUrls = new Set(pages.map((p) => p.url));
      const seenPairs = new Set();

      const categoryFilter = scope !== "all" ? { category: { $eq: scope } } : null;
      const searches = await Promise.all(
        samplePages.map(async (pg) => {
          const hits = await queryPineconeNamespace(env, pubNs, `${pg.title} ${pg.description || ""}`, 6, categoryFilter);
          return { pg, hits };
        })
      );

      for (const { pg, hits } of searches) {
        for (const hit of hits) {
          if (!hit.url || hit.url === pg.url || !allowedUrls.has(hit.url)) continue;
          const sim = Number(hit.score || 0);
          if (sim < threshold) continue;
          const key = [pg.url, hit.url].sort().join("::");
          if (seenPairs.has(key)) continue;
          seenPairs.add(key);

          const other = pages.find((p) => p.url === hit.url) || { title: hit.title, metro: "" };
          pairs.push(buildPairReport(pg, other, sim));
        }
      }
      source = "tsbr-vector-engine";
    } catch (err) {
      console.error("TSBR vector cannibalization scan fell back to TF-IDF:", err);
    }
  }

  if (source !== "tsbr-vector-engine") {
    const vectors = pages.map((p) => tokenizeFreq(`${p.title} ${p.description || ""} ${(p.text || "").slice(0, 500)}`));
    for (let i = 0; i < pages.length; i++) {
      for (let j = i + 1; j < pages.length; j++) {
        const sim = cosineSim(vectors[i], vectors[j]);
        if (sim >= threshold) {
          pairs.push(buildPairReport(pages[i], pages[j], sim));
        }
      }
    }
  }

  pairs.sort((a, b) => b.similarity - a.similarity);

  return cors(
    json({
      ok: true,
      source,
      scope,
      threshold,
      pagesScanned: pages.length,
      flaggedCount: pairs.length,
      pairs: pairs.slice(0, 12),
    })
  );
}

function buildPairReport(a, b, sim) {
  const rounded = Number(sim.toFixed(3));
  const severity = rounded >= 0.78 ? "HIGH RISK" : rounded >= 0.62 ? "WATCH" : "MODERATE";
  const sharedTerms = findSharedTerms(a, b);
  const recommendation =
    a.category === "location" && b.category === "location"
      ? `Differentiate ${a.metro || a.url} vs. ${b.metro || b.url} with unique named industrial corridors, distinct client case metrics, and non-duplicate H1/FAQ wording; cross-link via .silo-nav only.`
      : `Narrow primary H1/title intent between ${a.url} and ${b.url}, or consolidate overlapping sections into the stronger canonical pillar page.`;

  return {
    pageA: { url: a.url, title: a.title, metro: a.metro || "Statewide" },
    pageB: { url: b.url, title: b.title, metro: b.metro || "Statewide" },
    similarity: rounded,
    severity,
    sharedTerms,
    recommendation,
  };
}

function tokenizeFreq(text) {
  const words = String(text || "").toLowerCase().match(/[a-z0-9]{3,}/g) || [];
  const freq = {};
  for (const w of words) {
    if (STOPWORDS.has(w)) continue;
    freq[w] = (freq[w] || 0) + 1;
  }
  return freq;
}

function cosineSim(a, b) {
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (const k in a) {
    magA += a[k] * a[k];
    if (b[k]) dot += a[k] * b[k];
  }
  for (const k in b) magB += b[k] * b[k];
  if (!magA || !magB) return 0;
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

function findSharedTerms(a, b) {
  const setA = new Set(Object.keys(tokenizeFreq(`${a.title} ${a.description || ""}`)));
  const setB = new Set(Object.keys(tokenizeFreq(`${b.title} ${b.description || ""}`)));
  const shared = [];
  for (const t of setA) {
    if (setB.has(t)) shared.push(t);
  }
  return shared.slice(0, 6);
}
