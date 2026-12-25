/**
 * TSBR email list & audit campaign signup API.
 * Forwards to FormSubmit, enriches incoming audit leads with the best-matched
 * TSBR case study & quick-win guide (via TSBR Vector Brain or local index),
 * and optionally adds contacts to Brevo when BREVO_API_KEY is set.
 */

import { queryPineconePublic, loadLocalIndex, scoreLocalItems } from "./search.js";

const FORM_ENDPOINT = "https://formsubmit.co/ajax/hello@tsbrenterprises.com";
const SITE_ORIGIN = "https://tsbrenterprises.com";

export async function onRequestOptions() {
  return cors(new Response(null, { status: 204 }));
}

export async function onRequestPost(context) {
  const { request, env } = context;

  let data;
  try {
    data = await request.json();
  } catch {
    return cors(json({ ok: false, error: "Invalid JSON" }, 400));
  }

  const campaign = data.campaign || "newsletter";
  const email = (data.email || "").trim().toLowerCase();
  const name = (data.name || "").trim();

  if (!email || !email.includes("@")) {
    return cors(json({ ok: false, error: "Valid email required" }, 400));
  }

  const sequences = {
    "audit-series": {
      subject: "New Audit Lead — TSBR Email Series",
      list: "tsbr-audit-leads",
      autoresponse:
        "Thanks for requesting your free Texas SEO audit! Mike Kaswatuka will review your GMB profile, Map Pack rankings, citations, and AI visibility. Expect your 15-point written report soon. — The Stone Builders Rejected",
    },
    newsletter: {
      subject: "New Newsletter Subscriber — TSBR Insider",
      list: "tsbr-newsletter",
      autoresponse:
        "Welcome to TSBR Insider! Use code TSBR15 for 15% off your first SEO engagement. You'll receive Texas local SEO tips, new blog posts, exclusive offers, and upcoming service announcements. — The Stone Builders Rejected",
    },
  };

  const seq = sequences[campaign] || sequences.newsletter;

  // Enrich audit/contact leads with semantically matched TSBR proof & guide
  const leadContext = [data.business, data.message, data.metro, data.service]
    .filter(Boolean)
    .join(" ")
    .trim();
  const recommended = await findMatchedProof(env, request.url, leadContext);

  const payload = {
    email,
    name: name || "Subscriber",
    phone: data.phone || "",
    business: data.business || "",
    metro: data.metro || "",
    service: data.service || "",
    locations: data.locations || "",
    estimated_tier: data.estimated_tier || "",
    subscription_tier: data.subscription_tier || "",
    billing_interval: data.billing_interval || "",
    message: data.message || "",
    campaign,
    list: seq.list,
    discount_code: data.discount_code || (campaign === "newsletter" ? "TSBR15" : ""),
    recommended_case_study: recommended.caseStudy
      ? `${recommended.caseStudy.title} (${SITE_ORIGIN}/${recommended.caseStudy.url})`
      : "",
    recommended_guide: recommended.guide
      ? `${recommended.guide.title} (${SITE_ORIGIN}/${recommended.guide.url})`
      : "",
    lead_match_source: recommended.source,
    _subject: data.subscription_tier
      ? `${seq.subject} [${data.subscription_tier}]`
      : seq.subject,
    _template: "table",
    _captcha: "false",
    _autoresponse: seq.autoresponse,
  };

  let formDelivered = false;
  let brevoDelivered = false;

  try {
    const formRes = await fetch(FORM_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Origin: SITE_ORIGIN,
        Referer: `${SITE_ORIGIN}/`,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(12000),
    });

    if (formRes.ok) {
      formDelivered = true;
    } else {
      const errText = await formRes.text();
      console.error("FormSubmit error:", errText);
    }
  } catch (e) {
    console.error("FormSubmit fetch failed:", e);
  }

  if (env && env.BREVO_API_KEY) {
    try {
      const listId =
        campaign === "audit-series"
          ? env.BREVO_AUDIT_LIST_ID
          : env.BREVO_NEWSLETTER_LIST_ID;

      const brevoRes = await fetch("https://api.brevo.com/v3/contacts", {
        method: "POST",
        headers: {
          "api-key": env.BREVO_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          attributes: {
            FIRSTNAME: name.split(" ")[0] || name,
            LASTNAME: name.split(" ").slice(1).join(" ") || "",
            CAMPAIGN: campaign,
            PHONE: data.phone || "",
            BUSINESS: data.business || "",
          },
          listIds: listId ? [Number(listId)] : [],
          updateEnabled: true,
        }),
      });
      if (brevoRes.ok || brevoRes.status === 204) {
        brevoDelivered = true;
      } else {
        console.error("Brevo non-OK response:", brevoRes.status);
      }
    } catch (e) {
      console.error("Brevo error:", e);
    }
  }

  if (!formDelivered && !brevoDelivered) {
    return cors(
      json(
        {
          ok: false,
          error:
            "Unable to deliver your request right now. Please call (682) 358-3942 or email hello@tsbrenterprises.com.",
        },
        502
      )
    );
  }

  return cors(
    json({
      ok: true,
      campaign,
      list: seq.list,
      recommended,
      message:
        campaign === "audit-series"
          ? "You're enrolled in our audit email series. Check your inbox for next steps."
          : "Welcome to TSBR Insider! Check your email for your 15% discount code.",
    })
  );
}

async function findMatchedProof(env, requestUrl, queryText) {
  const defaultProof = {
    source: "default",
    caseStudy: {
      title: "Proven Texas B2B Local SEO Case Studies",
      url: "case-studies.html",
    },
    guide: {
      title: "The GMB Velocity System: Why Static Profiles Lose in Texas",
      url: "blog/gmb-velocity-system-texas.html",
    },
  };

  if (!queryText || queryText.length < 3) {
    return defaultProof;
  }

  let hits = [];
  let source = "local-index";

  if (env && env.PINECONE_API_KEY && env.PINECONE_INDEX_HOST) {
    try {
      hits = await queryPineconePublic(env, { query: queryText, topK: 8 });
      if (hits.length > 0) source = "tsbr-vector";
    } catch (err) {
      console.error("Lead enrichment vector match failed:", err);
    }
  }

  if (hits.length === 0) {
    const items = await loadLocalIndex(env, requestUrl);
    hits = scoreLocalItems(items, { query: queryText, topK: 8 });
  }

  if (hits.length === 0) {
    return defaultProof;
  }

  const caseHit =
    hits.find((h) => h.category === "case-study") ||
    hits.find((h) => h.category === "service" || h.category === "location");
  const guideHit =
    hits.find((h) => h.category === "blog") ||
    hits.find((h) => h.url !== (caseHit && caseHit.url));

  return {
    source,
    caseStudy: caseHit
      ? { title: caseHit.title, url: caseHit.url }
      : defaultProof.caseStudy,
    guide: guideHit ? { title: guideHit.title, url: guideHit.url } : defaultProof.guide,
  };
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
