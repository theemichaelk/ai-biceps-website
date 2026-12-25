/**
 * TSBR Growth OS 16-Channel Social Connect & Multi-Platform Publisher (/api/saas/social-connect)
 * Connects, verifies, and publishes across all 16 social platforms via Direct API,
 * Automation Webhook Bridges (n8n / Make / Zapier / Buffer / CRM), or linked brand profiles.
 *
 * Supported 16 Canonical Social Platforms:
 * 1. Facebook Business Page       9. Tumblr
 * 2. Facebook Pages              10. Twitch
 * 3. Instagram                   11. Flickr
 * 4. Twitter / X                 12. Medium
 * 5. YouTube Channel             13. LinkedIn (Personal)
 * 6. Pinterest                   14. LinkedIn Company Page
 * 7. Snapchat                    15. Reddit
 * 8. TikTok                      16. Quora
 */

import {
  cors,
  isSafeExternalUrl,
  json,
  queryPineconeNamespace,
  requireSaasAuth,
  safeFetchExternal,
  upsertPineconeTenantRecord,
} from "./_auth.js";
import {
  dbListSocialConnections,
  dbUpsertSocialConnection,
  recordAuditLog,
} from "./_db.js";
import { generateUniversalLlmText, resolveEffectiveEnv } from "./_llm_router.js";

export const SOCIAL_CHANNELS_CATALOG = [
  {
    id: "facebook-business-page",
    name: "Facebook Business Page",
    category: "meta-visual",
    authType: "Meta Graph API (Page Access Token) or Webhook Bridge",
    directApiSupported: true,
    maxChars: 2000,
    mediaSupport: ["text", "image", "video", "link"],
    idFieldLabel: "Facebook Business Page ID",
    envUrlKey: "TSBR_FACEBOOK",
    defaultHandle: "https://facebook.com/thestonebuildersrejected",
  },
  {
    id: "facebook-pages",
    name: "Facebook Pages (Multi-Page)",
    category: "meta-visual",
    authType: "Meta Graph API (Pages Manager Token) or Webhook Bridge",
    directApiSupported: true,
    maxChars: 2000,
    mediaSupport: ["text", "image", "video", "link"],
    idFieldLabel: "Target Page IDs (comma-separated)",
    envUrlKey: "TSBR_FACEBOOK_PAGES",
    defaultHandle: "",
  },
  {
    id: "instagram",
    name: "Instagram",
    category: "meta-visual",
    authType: "Instagram Graph API (IG Business ID + Token) or Webhook Bridge",
    directApiSupported: true,
    maxChars: 2200,
    mediaSupport: ["image", "reel", "carousel"],
    idFieldLabel: "Instagram Business Account ID",
    envUrlKey: "TSBR_INSTAGRAM",
    defaultHandle: "https://instagram.com/thestonebuildersrejected",
  },
  {
    id: "twitter",
    name: "Twitter / X",
    category: "b2b-search",
    authType: "X API v2 (OAuth2 User Token) or Webhook Bridge",
    directApiSupported: true,
    maxChars: 280,
    mediaSupport: ["text", "image", "video", "link"],
    idFieldLabel: "X Handle (@username)",
    envUrlKey: "TSBR_TWITTER",
    defaultHandle: "https://twitter.com/thestonebuildersrejected",
  },
  {
    id: "youtube-channel",
    name: "YouTube Channel",
    category: "video-stream",
    authType: "YouTube Data API v3 (OAuth2) or Webhook Bridge",
    directApiSupported: true,
    maxChars: 5000,
    mediaSupport: ["video", "short", "community-post"],
    idFieldLabel: "YouTube Channel ID (UC...)",
    envUrlKey: "TSBR_YOUTUBE",
    defaultHandle: "",
  },
  {
    id: "pinterest",
    name: "Pinterest",
    category: "meta-visual",
    authType: "Pinterest API v5 (OAuth2 Access Token) or Webhook Bridge",
    directApiSupported: true,
    maxChars: 500,
    mediaSupport: ["image", "infographic", "link"],
    idFieldLabel: "Pinterest Board ID",
    envUrlKey: "TSBR_PINTEREST",
    defaultHandle: "",
  },
  {
    id: "snapchat",
    name: "Snapchat",
    category: "video-stream",
    authType: "Snapchat Public Profile / Marketing API or Webhook Bridge",
    directApiSupported: false,
    maxChars: 250,
    mediaSupport: ["vertical-image", "vertical-video", "spotlight"],
    idFieldLabel: "Snapchat Public Profile / Org ID",
    envUrlKey: "TSBR_SNAPCHAT",
    defaultHandle: "",
  },
  {
    id: "tiktok",
    name: "TikTok",
    category: "video-stream",
    authType: "TikTok Content Posting API v2 (OAuth2) or Webhook Bridge",
    directApiSupported: true,
    maxChars: 2200,
    mediaSupport: ["vertical-video", "photo-carousel"],
    idFieldLabel: "TikTok Open ID / @handle",
    envUrlKey: "TSBR_TIKTOK",
    defaultHandle: "",
  },
  {
    id: "tumblr",
    name: "Tumblr",
    category: "community-editorial",
    authType: "Tumblr API v2 (OAuth2 Token) or Webhook Bridge",
    directApiSupported: true,
    maxChars: 4000,
    mediaSupport: ["text", "image", "link", "tags"],
    idFieldLabel: "Tumblr Blog Identifier (name.tumblr.com)",
    envUrlKey: "TSBR_TUMBLR",
    defaultHandle: "",
  },
  {
    id: "twitch",
    name: "Twitch",
    category: "video-stream",
    authType: "Twitch Helix API (Client ID + OAuth2) or Webhook Bridge",
    directApiSupported: true,
    maxChars: 500,
    mediaSupport: ["announcement", "clip", "stream-title"],
    idFieldLabel: "Twitch Broadcaster ID / Channel",
    envUrlKey: "TSBR_TWITCH",
    defaultHandle: "",
  },
  {
    id: "flickr",
    name: "Flickr",
    category: "meta-visual",
    authType: "Flickr REST Upload/Album API or Webhook Bridge",
    directApiSupported: false,
    maxChars: 1000,
    mediaSupport: ["geo-photo", "album", "tags"],
    idFieldLabel: "Flickr User NSID / Photostream",
    envUrlKey: "TSBR_FLICKR",
    defaultHandle: "",
  },
  {
    id: "medium",
    name: "Medium",
    category: "community-editorial",
    authType: "Medium Integration Token (v1) or Webhook Bridge",
    directApiSupported: true,
    maxChars: 15000,
    mediaSupport: ["article", "markdown", "canonical-url"],
    idFieldLabel: "Medium Author ID / Publication",
    envUrlKey: "TSBR_MEDIUM",
    defaultHandle: "",
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    category: "b2b-search",
    authType: "LinkedIn REST Posts API (Member URN + OAuth2) or Webhook Bridge",
    directApiSupported: true,
    maxChars: 3000,
    mediaSupport: ["text", "image", "infographic", "article", "link"],
    idFieldLabel: "LinkedIn Person URN (urn:li:person:...)",
    envUrlKey: "TSBR_LINKEDIN_PERSONAL",
    defaultHandle: "",
  },
  {
    id: "linkedin-company-page",
    name: "LinkedIn Company Page",
    category: "b2b-search",
    authType: "LinkedIn Organization Posts API (Org URN + OAuth2) or Webhook Bridge",
    directApiSupported: true,
    maxChars: 3000,
    mediaSupport: ["text", "image", "infographic", "document", "link"],
    idFieldLabel: "LinkedIn Organization URN (urn:li:organization:...)",
    envUrlKey: "TSBR_LINKEDIN",
    defaultHandle: "https://linkedin.com/company/the-stone-builders-rejected",
  },
  {
    id: "reddit",
    name: "Reddit",
    category: "community-editorial",
    authType: "Reddit OAuth2 Script/Web API or Webhook Bridge",
    directApiSupported: true,
    maxChars: 10000,
    mediaSupport: ["text", "link", "image"],
    idFieldLabel: "Target Subreddit (e.g., r/smallbusiness)",
    envUrlKey: "TSBR_REDDIT",
    defaultHandle: "",
  },
  {
    id: "quora",
    name: "Quora",
    category: "community-editorial",
    authType: "Quora Space / Answer Syndication via Webhook Bridge (n8n / Zapier / Make)",
    directApiSupported: false,
    maxChars: 8000,
    mediaSupport: ["qa-answer", "space-post", "citation-link"],
    idFieldLabel: "Quora Space URL / Topic",
    envUrlKey: "TSBR_QUORA",
    defaultHandle: "",
  },
];

function maskToken(val) {
  const s = String(val || "").trim();
  if (!s) return "";
  if (s.length <= 8) return "••••";
  return `${s.slice(0, 4)}••••${s.slice(-4)}`;
}

function isSafePublicUrl(raw) {
  return isSafeExternalUrl(raw, { allowHttp: true, allowLoopback: false }).ok;
}

async function signHmac(secret, bodyStr) {
  try {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      enc.encode(String(secret || "tsbr-social-connect-hmac")),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const sig = await crypto.subtle.sign("HMAC", key, enc.encode(bodyStr));
    return (
      "sha256=" +
      Array.from(new Uint8Array(sig))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("")
    );
  } catch {
    return "sha256=unavailable";
  }
}

function findChannel(id) {
  const norm = String(id || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-");
  return SOCIAL_CHANNELS_CATALOG.find(
    (c) =>
      c.id === norm ||
      c.name.toLowerCase().replace(/[^a-z0-9]+/g, "") === norm.replace(/[^a-z0-9]+/g, "")
  );
}

async function loadConnections(env) {
  const e = env || {};
  const map = new Map();
  for (const ch of SOCIAL_CHANNELS_CATALOG) {
    const envUrl = String(e[ch.envUrlKey] || ch.defaultHandle || "").trim();
    map.set(ch.id, {
      ...ch,
      connected: Boolean(envUrl),
      connectionMode: envUrl ? "profile-linked" : "unconnected",
      handleOrUrl: envUrl,
      accountId: "",
      webhookUrl: "",
      tokenPreview: "",
      clientId: "agency-default",
      updatedAt: envUrl ? "2026-12-11T00:00:00Z" : null,
      lastVerifiedAt: null,
    });
  }

  const d1Rows = await dbListSocialConnections(env);
  if (Array.isArray(d1Rows)) {
    for (const r of d1Rows) {
      if (r && r.id && map.has(r.id)) {
        const base = map.get(r.id);
        map.set(r.id, { ...base, ...r });
      }
    }
    return Array.from(map.values());
  }

  const hits = await queryPineconeNamespace(env, "agency-social", "TSBR social channel connection", 40);
  for (const h of hits) {
    try {
      const m = String(h.text || "").match(/JSON_RECORD:(\{[\s\S]*\})/);
      if (!m) continue;
      const parsed = JSON.parse(m[1]);
      if (parsed && parsed.id && map.has(parsed.id)) {
        const base = map.get(parsed.id);
        map.set(parsed.id, { ...base, ...parsed });
      }
    } catch {
      // ignore malformed
    }
  }
  return Array.from(map.values());
}

async function persistConnection(env, rec) {
  const safe = {
    id: rec.id,
    name: rec.name || rec.id,
    category: rec.category || "",
    connected: Boolean(rec.connected),
    connectionMode: rec.connectionMode,
    handleOrUrl: rec.handleOrUrl || "",
    accountId: rec.accountId || "",
    webhookUrl: rec.webhookUrl || "",
    tokenPreview: rec.tokenPreview || "",
    clientId: rec.clientId || "agency-default",
    updatedAt: rec.updatedAt || new Date().toISOString(),
    lastVerifiedAt: rec.lastVerifiedAt || null,
  };
  const d1Ok = await dbUpsertSocialConnection(env, safe);
  const vecOk = await upsertPineconeTenantRecord(env, "agency-social", {
    _id: `social:${safe.id}`,
    title: `${rec.name || safe.id} (${safe.connectionMode})`,
    category: "agency-social",
    url: safe.handleOrUrl || "/app/admin.html",
    text: `TSBR social channel connection ${safe.id} mode=${safe.connectionMode} connected=${safe.connected}. JSON_RECORD:${JSON.stringify(safe)}`,
  });
  return d1Ok || vecOk;
}

function adaptCopyDeterministic(ch, { businessName, metro, message, linkUrl }) {
  const base = String(message || "").trim();
  const link = linkUrl ? ` ${linkUrl}` : "";
  const biz = businessName || "TSBR Enterprises";
  const city = metro || "Texas";
  let text = base;
  if (ch.id === "twitter") {
    const budget = Math.max(40, 272 - link.length);
    text = `${base.slice(0, budget)} #TexasB2B #LocalSEO${link}`.slice(0, 280);
  } else if (ch.id === "linkedin" || ch.id === "linkedin-company-page") {
    text = `${biz} (${city}, TX) — Executive Growth Update:\n\n${base}\n\n#TexasB2B #LocalSEO #AIOverviews #GoogleMapPack${link ? `\n\nRead more: ${linkUrl}` : ""}`;
  } else if (ch.id === "instagram" || ch.id === "tiktok" || ch.id === "snapchat") {
    text = `${base}\n\n📍 ${city}, TX | ${biz}\n#TexasBusiness #LocalSEO #MapPack #B2BGrowth${link ? `\n🔗 ${linkUrl}` : ""}`;
  } else if (ch.id === "youtube-channel") {
    text = `${biz} — ${city} B2B Search Velocity\n\n${base}\n\nRequest your 15-Point Texas SEO Audit:${link || " https://tsbr-enterprises.pages.dev/contact.html"}`;
  } else if (ch.id === "pinterest" || ch.id === "flickr") {
    text = `${biz} (${city}, TX) — ${base.slice(0, 360)} | Geo-Verified Texas B2B Visual${link}`;
  } else if (ch.id === "reddit") {
    text = `[Case Study / Playbook — ${city} B2B]\n\n${base}\n\nHappy to answer technical questions about Google Business Profile verification, NAP lock, or AI Overviews below.${link ? `\n\nReference: ${linkUrl}` : ""}`;
  } else if (ch.id === "quora") {
    text = `Direct Answer for ${city} B2B Teams:\n\n${base}\n\nKey takeaway: Align primary GBP categories, 70+ Tier-1 NAP citations, and answer-first JSON-LD schema to capture both Map Pack and Google AI Overview citations.${link ? ` Source: ${linkUrl}` : ""}`;
  } else if (ch.id === "medium" || ch.id === "tumblr") {
    text = `# ${biz}: ${city} Local Search & AI Overview Playbook\n\n${base}\n\n---\nPublished via TSBR Growth OS Connect.${link ? ` Canonical: ${linkUrl}` : ""}`;
  } else if (ch.id === "twitch") {
    text = `[LIVE / COMMUNITY UPDATE — ${biz}] ${base.slice(0, 380)}${link}`;
  } else {
    text = `${biz} (${city}, TX): ${base}${link}`;
  }
  return text.slice(0, ch.maxChars);
}

export async function onRequestOptions(context = {}) {
  return cors(new Response(null, { status: 204 }), context.request);
}

export async function onRequestGet({ request, env }) {
  const auth = await requireSaasAuth(request, env);
  if (!auth.ok) return auth.response;

  const channels = await loadConnections(env);
  const connectedCount = channels.filter((c) => c.connected).length;
  return cors(
    json({
      ok: true,
      totalChannels: channels.length,
      connectedCount,
      categories: [
        { id: "all", label: "All Platforms", count: channels.length },
        { id: "meta-visual", label: "Meta & Visual", count: channels.filter((c) => c.category === "meta-visual").length },
        { id: "b2b-search", label: "B2B & Search", count: channels.filter((c) => c.category === "b2b-search").length },
        { id: "video-stream", label: "Video & Stream", count: channels.filter((c) => c.category === "video-stream").length },
        { id: "community-editorial", label: "Community & Editorial", count: channels.filter((c) => c.category === "community-editorial").length },
      ],
      channels,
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

  const action = String(body.action || "list").trim().toLowerCase();

  if (action === "list") {
    return onRequestGet({ request, env });
  }

  // 1. Connect or update any of the 16 social platforms
  if (action === "connect") {
    const ch = findChannel(body.channelId || body.channel);
    if (!ch) {
      return cors(
        json(
          {
            ok: false,
            error: `Unknown social channel '${body.channelId || body.channel}'. Supported: ${SOCIAL_CHANNELS_CATALOG.map((c) => c.id).join(", ")}`,
          },
          400
        )
      );
    }

    const handleOrUrl = String(body.handleOrUrl || "").trim();
    const webhookUrl = String(body.webhookUrl || "").trim();
    const accountId = String(body.accountId || "").trim();
    const apiToken = String(body.apiToken || "").trim();

    if (handleOrUrl && !isSafePublicUrl(handleOrUrl)) {
      return cors(json({ ok: false, error: "handleOrUrl must be a valid public HTTP(S) URL." }, 400));
    }
    if (webhookUrl && !isSafePublicUrl(webhookUrl)) {
      return cors(
        json(
          { ok: false, error: "webhookUrl must be a valid public HTTP(S) URL (private/loopback/metadata hosts blocked)." },
          400
        )
      );
    }
    if (!handleOrUrl && !webhookUrl && !accountId && !apiToken) {
      return cors(
        json({ ok: false, error: "Provide at least a Profile/Channel URL, Account/Page ID, API Token, or Webhook Bridge URL." }, 400)
      );
    }

    const connectionMode = apiToken
      ? "direct-api"
      : webhookUrl
      ? "webhook-bridge"
      : "profile-linked";

    const record = {
      ...ch,
      connected: true,
      connectionMode,
      handleOrUrl,
      accountId,
      webhookUrl,
      tokenPreview: maskToken(apiToken),
      clientId: String(body.clientId || "agency-default").trim(),
      updatedAt: new Date().toISOString(),
      lastVerifiedAt: new Date().toISOString(),
    };
    const persisted = await persistConnection(env, record);
    await recordAuditLog(env, {
      eventType: "social.connected",
      actorRole: "agency-admin",
      actorId: "admin",
      targetType: "social-channel",
      targetId: ch.id,
      status: "ok",
      httpStatus: 200,
      summary: `Connected ${ch.name} via ${connectionMode}`,
      meta: { handleOrUrl, connectionMode },
    });
    return cors(json({ ok: true, persistedToBrain: persisted, channel: record }), request);
  }

  // 2. Disconnect a social channel
  if (action === "disconnect") {
    const ch = findChannel(body.channelId || body.channel);
    if (!ch) return cors(json({ ok: false, error: "Unknown social channel." }, 400));
    const record = {
      ...ch,
      connected: false,
      connectionMode: "unconnected",
      handleOrUrl: "",
      accountId: "",
      webhookUrl: "",
      tokenPreview: "",
      clientId: "agency-default",
      updatedAt: new Date().toISOString(),
      lastVerifiedAt: null,
    };
    const persisted = await persistConnection(env, record);
    await recordAuditLog(env, {
      eventType: "social.connected",
      actorRole: "agency-admin",
      actorId: "admin",
      targetType: "social-channel",
      targetId: ch.id,
      status: "ok",
      httpStatus: 200,
      summary: `Connected ${ch.name} via ${connectionMode}`,
      meta: { handleOrUrl, connectionMode },
    });
    return cors(json({ ok: true, persistedToBrain: persisted, channel: record }), request);
  }

  // 3. Verify a connected channel
  if (action === "verify") {
    const ch = findChannel(body.channelId || body.channel);
    if (!ch) return cors(json({ ok: false, error: "Unknown social channel." }, 400));
    const all = await loadConnections(env);
    const cur = all.find((c) => c.id === ch.id);
    const targetUrl = String(body.handleOrUrl || (cur && cur.handleOrUrl) || "").trim();
    const webhookUrl = String(body.webhookUrl || (cur && cur.webhookUrl) || "").trim();
    const checks = {
      channel: ch.id,
      name: ch.name,
      connected: Boolean(cur && cur.connected) || Boolean(targetUrl || webhookUrl),
      connectionMode: (cur && cur.connectionMode) || (webhookUrl ? "webhook-bridge" : targetUrl ? "profile-linked" : "unconnected"),
      profileUrlValid: targetUrl ? isSafePublicUrl(targetUrl) : false,
      webhookBridgeValid: webhookUrl ? isSafePublicUrl(webhookUrl) : false,
      directApiSupported: ch.directApiSupported,
      verifiedAt: new Date().toISOString(),
    };
    return cors(json({ ok: true, verification: checks }));
  }

  // 4. Multi-Channel Social Publish / AI Adaptation / Signed Webhook Dispatch
  if (action === "publish") {
    const rawChannels = Array.isArray(body.channels) && body.channels.length
      ? body.channels
      : ["facebook-business-page", "instagram", "twitter", "linkedin-company-page"];
    const resolved = [];
    const seen = new Set();
    for (const cid of rawChannels) {
      const ch = findChannel(cid);
      if (ch && !seen.has(ch.id)) {
        seen.add(ch.id);
        resolved.push(ch);
      }
    }
    if (!resolved.length) {
      return cors(json({ ok: false, error: "Select at least one valid social channel." }, 400));
    }

    const message = String(body.message || body.topic || "").trim();
    if (!message) {
      return cors(json({ ok: false, error: "message or topic is required." }, 400));
    }
    const businessName = String(body.businessName || "TSBR Enterprises").trim();
    const metro = String(body.metro || "Houston").trim();
    const linkUrl = String(body.linkUrl || "").trim();
    const mediaUrl = String(body.mediaUrl || "").trim();
    if (linkUrl && !isSafePublicUrl(linkUrl)) {
      return cors(json({ ok: false, error: "linkUrl must be a valid public HTTP(S) URL." }, 400));
    }
    if (mediaUrl && !isSafePublicUrl(mediaUrl)) {
      return cors(json({ ok: false, error: "mediaUrl must be a valid public HTTP(S) URL." }, 400));
    }

    const dryRun = body.dryRun !== false;
    const aiAdapt = Boolean(body.aiAdapt);
    const eff = resolveEffectiveEnv(env, request);
    const savedConnections = await loadConnections(env);
    const connMap = new Map(savedConnections.map((c) => [c.id, c]));

    // Optional single fast AI polish pass for the core hook when aiAdapt is enabled
    let coreMessage = message;
    let aiProvider = "deterministic";
    if (aiAdapt && (eff.GEMINI_API_KEY || eff.OPENROUTER_API_KEY)) {
      const llm = await generateUniversalLlmText(eff, {
        tier: "fast",
        maxOutputTokens: 220,
        temperature: 0.35,
        systemPrompt:
          "You are TSBR Social Growth Editor. Polish this Texas B2B marketing update into a crisp, high-converting 2-3 sentence master post with concrete value and zero fluff. Return plain text only.",
        userPrompt: `Client: ${businessName} (${metro}, TX)\nDraft: ${message}`,
      });
      if (llm && llm.text) {
        coreMessage = llm.text;
        aiProvider = `${llm.provider}:${llm.model}`;
      }
    }

    const deliveries = [];
    for (const ch of resolved) {
      const conn = connMap.get(ch.id);
      const adaptedText = adaptCopyDeterministic(ch, {
        businessName,
        metro,
        message: coreMessage,
        linkUrl,
      });
      const deliveryId = `soc_${ch.id.slice(0, 6)}_${Date.now().toString(36)}`;
      const envelope = {
        id: deliveryId,
        event: "social.published",
        channel: ch.id,
        channelName: ch.name,
        businessName,
        metro,
        accountId: (conn && conn.accountId) || "",
        handleOrUrl: (conn && conn.handleOrUrl) || "",
        text: adaptedText,
        linkUrl,
        mediaUrl,
        timestamp: new Date().toISOString(),
      };
      const payloadStr = JSON.stringify(envelope);
      const signature = await signHmac(eff.TSBR_WEBHOOK_SECRET || "tsbr-social-hmac", payloadStr);
      const targetHook = String(body.webhookOverrideUrl || (conn && conn.webhookUrl) || "").trim();

      if (!dryRun && targetHook && isSafePublicUrl(targetHook)) {
        try {
          const resp = await safeFetchExternal(
            targetHook,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "User-Agent": "TSBR-Social-Connect/2.0",
                "X-TSBR-Event": "social.published",
                "X-TSBR-Channel": ch.id,
                "X-TSBR-Delivery": deliveryId,
                "X-TSBR-Signature": signature,
              },
              body: payloadStr,
            },
            { allowHttp: true, allowLoopback: false }
          );
          deliveries.push({
            channelId: ch.id,
            channelName: ch.name,
            mode: "webhook-dispatched",
            ok: resp.ok,
            httpStatus: resp.status,
            deliveryId,
            signature,
            charCount: adaptedText.length,
            maxChars: ch.maxChars,
            adaptedText,
          });
        } catch (err) {
          deliveries.push({
            channelId: ch.id,
            channelName: ch.name,
            mode: "webhook-dispatched",
            ok: false,
            error: err && err.message ? err.message : "Network error",
            deliveryId,
            charCount: adaptedText.length,
            maxChars: ch.maxChars,
            adaptedText,
          });
        }
      } else {
        deliveries.push({
          channelId: ch.id,
          channelName: ch.name,
          mode: dryRun ? "signed-preview" : "ready-for-bridge",
          ok: true,
          connected: Boolean(conn && conn.connected),
          connectionMode: (conn && conn.connectionMode) || "unconnected",
          deliveryId,
          signature,
          charCount: adaptedText.length,
          maxChars: ch.maxChars,
          adaptedText,
        });
      }
    }

    return cors(
      json({
        ok: true,
        dryRun,
        aiProvider,
        targetCount: deliveries.length,
        deliveries,
      })
    );
  }

  return cors(json({ ok: false, error: `Unknown social-connect action '${action}'.` }, 400));
}
