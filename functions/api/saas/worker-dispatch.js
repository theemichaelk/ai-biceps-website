/**
 * TSBR Growth OS — Parallel SEO Execution Workers (POST /api/saas/worker-dispatch)
 * Executes 3 independent client sprint deliverables simultaneously (GBP Authority Post,
 * AEO FAQPage JSON-LD, and Texas B2B Verified Review Request Script).
 */

import { cors, json, queryPineconeNamespace, requireSaasAuth } from "./_auth.js";
import { generateGeminiText } from "./_gemini.js";

export async function onRequestOptions(context = {}) {
  return cors(new Response(null, { status: 204 }), context.request);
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

  const businessName = String(body.businessName || "").trim();
  const metro = String(body.metro || "Arlington / DFW").trim();
  const vertical = String(body.vertical || "Commercial B2B Services").trim();
  const focusTopic = String(body.focusTopic || `Commercial ${vertical} across ${metro}`).trim();

  if (!businessName) {
    return cors(json({ ok: false, error: "Business name is required." }, 400));
  }

  const privNs = String((env && env.PINECONE_PRIVATE_NAMESPACE) || "internal-sops").trim();
  const sopHits = await queryPineconeNamespace(env, privNs, `${vertical} GBP post AI overview FAQ review velocity`, 2);

  // Dispatch 3 parallel workers simultaneously
  const [gbpPostAi, reviewScriptAi, faqAnswerAi] = await Promise.all([
    generateGeminiText(env, {
      systemPrompt:
        "You are Worker 1 (TSBR GBP Authority Writer). Write a punchy 90-130 word Google Business Profile update for a Texas B2B company. Include local metro relevance, concrete capability, and a direct commercial RFQ CTA. Plain text only.",
      userPrompt: `Business: ${businessName} | Metro: ${metro}, TX | Vertical: ${vertical} | Topic: ${focusTopic}`,
      maxOutputTokens: 240,
    }),
    generateGeminiText(env, {
      systemPrompt:
        "You are Worker 3 (TSBR B2B Review Velocity Writer). Write a short, polite 4-sentence email/SMS review request that a Texas B2B project manager can send after finishing a commercial job, gently prompting the client to mention the service and Texas city. Plain text only.",
      userPrompt: `Business: ${businessName} | Metro: ${metro}, TX | Vertical: ${vertical} | Topic: ${focusTopic}`,
      maxOutputTokens: 180,
    }),
    generateGeminiText(env, {
      systemPrompt:
        "You are Worker 2 (TSBR AEO Answer Writer). Write a crisp 45-60 word answer-first response to a Texas B2B buyer asking who handles this commercial service in the metro. Plain text only.",
      userPrompt: `Question: Who provides reliable ${focusTopic} in ${metro}, Texas? Business: ${businessName} (${vertical}).`,
      maxOutputTokens: 140,
    }),
  ]);

  const gbpPost =
    gbpPostAi ||
    `${businessName} is actively supporting commercial and industrial teams across ${metro}, Texas with ${focusTopic}. ` +
      `When project timelines and uptime matter, our ${vertical} crew delivers documented response times, licensed field execution, and transparent commercial scoping across the greater ${metro} corridor.\n\n` +
      `Need a commercial estimate or site walk this week? Call our ${metro} team or request a fast RFQ directly through our website.`;

  const reviewScript =
    reviewScriptAi ||
    `Hi [Client Name], thank you for trusting ${businessName} with your recent ${focusTopic} project in ${metro}. ` +
      `Because local Texas facility and project managers rely heavily on verified Google reviews when shortlisting ${vertical} partners, a quick 2-sentence review mentioning the work we completed in ${metro} would mean a lot to our team. ` +
      `Here is our direct Google review link: [Insert GBP Review URL]. Thank you again for the partnership!`;

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: `Who provides commercial ${focusTopic} in ${metro}, Texas?`,
        acceptedAnswer: {
          "@type": "Answer",
          text:
            faqAnswerAi ||
            `${businessName} provides commercial ${vertical} and ${focusTopic} across ${metro} and surrounding Texas industrial corridors, offering rapid commercial scoping, verified compliance, and dedicated B2B support.`,
        },
      },
      {
        "@type": "Question",
        name: `How quickly can ${businessName} respond to a ${metro} commercial RFQ?`,
        acceptedAnswer: {
          "@type": "Answer",
          text: `${businessName} prioritizes Texas commercial inquiries with fast site assessments, written project scopes, and transparent scheduling across ${metro}.`,
        },
      },
    ],
  };

  return cors(
    json({
      ok: true,
      engine: gbpPostAi || reviewScriptAi ? "tsbr-parallel-engine" : sopHits.length ? "tsbr-vector" : "tsbr-core",
      businessName,
      metro,
      vertical,
      focusTopic,
      deliverables: {
        gbpPost,
        faqSchema,
        reviewScript,
      },
      verificationChecklist: [
        "Confirm GBP post includes a UTM-tagged link to the matching Texas location landing page.",
        "Validate FAQPage JSON-LD in /api/saas/verify-deliverable after publishing.",
        "Replace [Insert GBP Review URL] with the verified Google Business Profile review shortlink before sending.",
      ],
    })
  );
}
