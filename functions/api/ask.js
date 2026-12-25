/**
 * TSBR "Ask US" Grounded Local SEO Advisor API (Cloudflare Pages Function).
 * Retrieves verified public TSBR knowledge from the TSBR Vector Brain (`public-site` only)
 * with automatic fallback to `/assets/data/search-index.json`, and synthesizes a concise,
 * strictly grounded answer with clickable page citations.
 */

import { queryPineconePublic, loadLocalIndex, scoreLocalItems } from "./search.js";
import { checkRateLimit, extractClientIp } from "./saas/_db.js";

export async function onRequestOptions() {
  return cors(new Response(null, { status: 204 }));
}

export async function onRequestPost(context) {
  const { request, env } = context;

  // D1-backed public rate limit: 30 Ask US requests per 5 minutes per IP
  const ip = extractClientIp(request);
  const rl = await checkRateLimit(env, `ask-us:${ip}`, 30, 300);
  if (!rl.allowed) {
    const res = json(
      {
        ok: false,
        error: `Rate limit reached. Please wait ${rl.retryAfterSec} seconds before asking another question.`,
        retryAfterSec: rl.retryAfterSec,
      },
      429
    );
    const headers = new Headers(res.headers);
    headers.set("Retry-After", String(rl.retryAfterSec));
    return cors(new Response(res.body, { status: 429, headers }));
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return cors(json({ ok: false, error: "Invalid JSON body" }, 400));
  }

  const question = String(body.question || body.q || "").trim();
  const metro = String(body.metro || "").trim();
  const industry = String(body.industry || "").trim();

  if (!question || question.length < 3) {
    return cors(json({ ok: false, error: "Please enter a question about Texas local SEO, GMB, or AI Overviews." }, 400));
  }
  if (question.length > 500) {
    return cors(json({ ok: false, error: "Question too long (max 500 characters)." }, 400));
  }

  const enrichedQuery = [question, metro, industry].filter(Boolean).join(" ").trim();
  let source = "local-index";
  let hits = [];

  // 1. Try TSBR Vector Brain public namespace first
  if (env && env.PINECONE_API_KEY && env.PINECONE_INDEX_HOST) {
    try {
      hits = await queryPineconePublic(env, { query: enrichedQuery, topK: 5 });
      if (hits.length > 0) {
        source = "tsbr-vector";
      }
    } catch (err) {
      console.error("Ask US vector retrieval error:", err);
    }
  }

  // 2. Fallback to static local index if vector brain is unset or returned empty
  if (hits.length === 0) {
    const localItems = await loadLocalIndex(env, request.url);
    hits = scoreLocalItems(localItems, { query: enrichedQuery, topK: 5 });
    source = "local-index";
  }

  // 3. Synthesize grounded answer (TSBR AI synthesis or deterministic grounded extraction)
  let answer = "";
  if (hits.length > 0 && env && env.GEMINI_API_KEY) {
    try {
      const llmAnswer = await synthesizeWithGemini(env, question, hits);
      if (llmAnswer) {
        answer = llmAnswer;
        source = "tsbr-intelligence";
      }
    } catch (err) {
      console.error("AI synthesis failed, falling back to grounded extraction:", err);
    }
  }

  if (!answer) {
    answer = buildGroundedAnswer(question, hits);
  }

  const citations = hits.slice(0, 4).map((h) => ({
    title: h.title,
    url: h.url,
    category: h.category,
    metro: h.metro,
    snippet: h.snippet,
  }));

  const suggestedAuditPrompt = `Free 15-Point Audit inquiry regarding: "${question}"${
    metro ? ` (Texas Metro: ${metro})` : ""
  }${industry ? ` (Industry: ${industry})` : ""}`;

  return cors(
    json({
      ok: true,
      source,
      question,
      answer,
      citations,
      suggestedAuditPrompt,
    })
  );
}

async function synthesizeWithGemini(env, question, hits) {
  const model = String(env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
  const contextBlocks = hits
    .slice(0, 4)
    .map(
      (h, i) =>
        `[Source ${i + 1}] Title: ${h.title} | URL: ${h.url} | Category: ${h.category} | Metro: ${h.metro}\nExcerpt: ${h.snippet}`
    )
    .join("\n\n");

  const systemPrompt = [
    "You are the Ask US Local SEO Advisor for The Stone Builders Rejected (TSBR Enterprises), founded by Mike Kaswatuka in Arlington, TX.",
    "STRICT GROUNDING RULES:",
    "1. Answer ONLY using facts present in the provided TSBR source excerpts.",
    "2. Never invent prices, client names, guarantees, or statistics not in the excerpts.",
    "3. Keep your answer crisp, executive-ready, and 3-5 sentences long.",
    "4. End with one actionable next step pointing to Mike Kaswatuka's free 15-point written Texas SEO audit when helpful.",
  ].join("\n");

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Question: ${question}\n\nVerified TSBR Context:\n${contextBlocks}`,
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 320,
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`Gemini HTTP ${res.status}`);
  }

  const data = await res.json();
  const text =
    data &&
    data.candidates &&
    data.candidates[0] &&
    data.candidates[0].content &&
    data.candidates[0].content.parts &&
    data.candidates[0].content.parts.map((p) => p.text || "").join("").trim();

  return text || "";
}

function buildGroundedAnswer(question, hits) {
  if (!hits || hits.length === 0) {
    return (
      "I couldn't find an exact public page match for that specific question in TSBR's Texas Local SEO library. " +
      "Mike Kaswatuka personally reviews every Texas B2B Google Business Profile, Map Pack gap, and AI Overview visibility score — " +
      "use the button below to send this question directly for a free 15-point written audit, or call (682) 358-3942."
    );
  }

  const top = hits[0];
  const secondary = hits.find((h) => h.url !== top.url);

  const leadSnippet = cleanSentence(top.snippet);
  const parts = [];

  if (top.category === "faq") {
    parts.push(leadSnippet);
  } else {
    parts.push(`Based on TSBR's ${top.title}: ${leadSnippet}`);
  }

  if (secondary && secondary.snippet) {
    const secSnippet = cleanSentence(secondary.snippet);
    if (secSnippet && secSnippet !== leadSnippet) {
      parts.push(`Related insight (${secondary.title}): ${secSnippet}`);
    }
  }

  parts.push(
    "Want numbers tailored to your exact Texas metro and competitors? Send this question to Mike Kaswatuka for a free 15-point written audit."
  );

  return parts.join("\n\n");
}

function cleanSentence(str) {
  const s = String(str || "").replace(/\s+/g, " ").trim();
  if (!s) return "";
  if (/[.!?]$/.test(s)) return s;
  return `${s}.`;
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
  headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Content-Type");
  return new Response(response.body, { status: response.status, headers });
}
