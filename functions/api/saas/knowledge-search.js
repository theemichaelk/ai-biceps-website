/**
 * TSBR Growth OS — Admin & Dev/Ops Knowledge Brain API (/api/saas/knowledge-search)
 * - GET: Verifies SaaS Access Code and returns live TSBR Vector Brain namespace stats.
 * - POST: Runs authenticated semantic retrieval across internal, public, or tenant namespaces.
 */

import { loadLocalIndex, scoreLocalItems } from "../search.js";
import { AGENT_PERSONAS } from "./_agents_manifest.js";
import {
  cors,
  describePineconeStats,
  json,
  queryPineconeNamespace,
  requireSaasAuth,
} from "./_auth.js";

const ALLOWED_STATIC_NAMESPACES = new Set([
  "all-internal",
  "internal-sops",
  "agent-personas",
  "project-memory",
  "agency-subscriptions",
  "agency-billing",
  "agency-social",
  "agency-maps-intel",
  "agency-docs-intel",
  "agency-webhooks",
  "public-site",
]);

export async function onRequestOptions(context = {}) {
  return cors(new Response(null, { status: 204 }), context.request);
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const auth = await requireSaasAuth(request, env);
  if (!auth.ok) return auth.response;

  const stats = await describePineconeStats(env);
  if (stats) {
    return cors(
      json({
        ok: true,
        verified: true,
        source: "tsbr-vector",
        totalVectorCount: stats.totalVectorCount,
        dimension: stats.dimension,
        namespaces: stats.namespaces,
      })
    );
  }

  return cors(
    json({
      ok: true,
      verified: true,
      source: "offline",
      totalVectorCount: 0,
      dimension: 1024,
      namespaces: [
        { name: "internal-sops", vectorCount: 21 },
        { name: "agent-personas", vectorCount: Object.keys(AGENT_PERSONAS).length },
        { name: "project-memory", vectorCount: 31 },
        { name: "public-site", vectorCount: 619 },
      ],
    })
  );
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const auth = await requireSaasAuth(request, env);
  if (!auth.ok) return auth.response;

  let body;
  try {
    body = await request.json();
  } catch {
    return cors(json({ ok: false, error: "Invalid JSON body" }, 400));
  }

  const query = String(body.query || "").trim();
  const namespace = String(body.namespace || "all-internal").trim();
  const topK = Math.max(1, Math.min(12, parseInt(String(body.topK || 6), 10) || 6));

  if (!query || query.length < 2) {
    return cors(json({ ok: false, error: "Enter a query of at least 2 characters." }, 400));
  }

  const isTenantNs = /^tenant-[a-z0-9-]+$/.test(namespace);
  if (!ALLOWED_STATIC_NAMESPACES.has(namespace) && !isTenantNs) {
    return cors(json({ ok: false, error: `Unsupported namespace "${namespace}".` }, 400));
  }

  // 1. Live TSBR Vector Brain retrieval when configured
  if (env && env.PINECONE_API_KEY && env.PINECONE_INDEX_HOST) {
    const targets =
      namespace === "all-internal"
        ? ["internal-sops", "agent-personas", "project-memory"]
        : [namespace];

    const batches = await Promise.all(
      targets.map((ns) => queryPineconeNamespace(env, ns, query, Math.min(topK, 5)))
    );
    const merged = batches
      .flat()
      .sort((a, b) => (b.score || 0) - (a.score || 0))
      .slice(0, topK)
      .map((h) => ({
        namespace: h.namespace,
        title: h.title || h.url || "TSBR Knowledge",
        url: h.url,
        category: h.category || "knowledge",
        score: h.score,
        snippet: h.text.slice(0, 320),
      }));

    return cors(
      json({
        ok: true,
        source: "tsbr-vector",
        namespace,
        query,
        count: merged.length,
        results: merged,
      })
    );
  }

  // 2. Deterministic offline fallback (agent personas + public local index)
  const qLower = query.toLowerCase();
  const results = [];

  if (namespace === "agent-personas" || namespace === "all-internal") {
    for (const p of Object.values(AGENT_PERSONAS)) {
      const hay = `${p.id} ${p.role} ${p.description} ${p.prompt}`.toLowerCase();
      if (qLower.split(/\s+/).some((w) => w.length > 2 && hay.includes(w))) {
        results.push({
          namespace: "agent-personas",
          title: `${p.role} (${p.id})`,
          url: `plugins/${p.plugin}/agents/${p.id}.md`,
          category: "agent-persona",
          score: 0.72,
          snippet: `${p.description} ${p.prompt.slice(0, 180)}`,
        });
      }
    }
  }

  if (results.length < topK) {
    const items = await loadLocalIndex(env, request.url);
    const hits = scoreLocalItems(items, { query, topK });
    for (const h of hits) {
      results.push({
        namespace: "public-site",
        title: h.title,
        url: h.url,
        category: h.category,
        score: h.score,
        snippet: h.snippet,
      });
    }
  }

  return cors(
    json({
      ok: true,
      source: "offline-fallback",
      namespace,
      query,
      count: results.slice(0, topK).length,
      results: results.slice(0, topK),
    })
  );
}
