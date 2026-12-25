/**
 * TSBR Growth OS — Multi-Agent Preset Squad Orchestrator (POST /api/saas/team-run)
 * Dispatches specialized TSBR domain agents compiled from plugins/tsbr-* in parallel
 * with tiered model routing and TSBR Vector Brain SOP grounding.
 */

import { AGENT_PERSONAS, PRESET_TEAMS } from "./_agents_manifest.js";
import { cors, json, queryPineconeNamespace, requireSaasAuth } from "./_auth.js";
import { generateGeminiText, resolveGeminiModel } from "./_gemini.js";

export async function onRequestOptions(context = {}) {
  return cors(new Response(null, { status: 204 }), context.request);
}

export async function onRequestGet(context) {
  const auth = await requireSaasAuth(context.request, context.env);
  if (!auth.ok) return auth.response;
  return cors(
    json({
      ok: true,
      teams: Object.values(PRESET_TEAMS),
      agents: Object.values(AGENT_PERSONAS),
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

  const teamId = String(body.teamId || "texas-launch").trim();
  const team = PRESET_TEAMS[teamId];
  if (!team) {
    return cors(
      json(
        {
          ok: false,
          error: `Unknown teamId "${teamId}". Available teams: ${Object.keys(PRESET_TEAMS).join(", ")}`,
        },
        400
      )
    );
  }

  const businessName = String(body.businessName || "Texas B2B Client").trim().slice(0, 140);
  const metro = String(body.metro || "Houston").trim().slice(0, 80);
  const vertical = String(body.vertical || "Industrial Equipment & Supply").trim().slice(0, 120);
  const goal = String(body.goal || `Capture Top-3 Map Pack and AI Overviews for ${vertical} in ${metro}`).trim().slice(0, 360);

  const privNs = String((env && env.PINECONE_PRIVATE_NAMESPACE) || "internal-sops").trim();
  const sopHits = await queryPineconeNamespace(env, privNs, `${team.name} ${metro} ${vertical} ${goal}`, 3);
  const sopContext = sopHits.map((h) => `- [${h.title}] ${h.text.slice(0, 380)}`).join("\n");

  // Dispatch every specialist agent in the preset squad in parallel
  const outputs = await Promise.all(
    team.agents.map(async (agentId) => {
      const persona = AGENT_PERSONAS[agentId];
      const tier = persona.modelTier || "fast";
      const model = resolveGeminiModel(env, tier);

      const aiText = await generateGeminiText(env, {
        tier,
        maxOutputTokens: tier === "deep" ? 360 : 260,
        temperature: 0.25,
        systemPrompt:
          `You are "${persona.role}" (${persona.id}) inside the TSBR Enterprises multi-agent growth platform. ` +
          `Follow your mandate strictly: ${persona.prompt}\n` +
          "Keep output concise, structured with short bullet points, and specifically tailored to Texas B2B commercial buyers.",
        userPrompt:
          `Squad: ${team.name}\nClient: ${businessName}\nTexas Metro: ${metro}\nVertical: ${vertical}\nObjective: ${goal}\n\n` +
          `TSBR Playbook Context:\n${sopContext || "Apply TSBR GMB Velocity System & AI Overview Playbook."}`,
      });

      return {
        agentId: persona.id,
        plugin: persona.plugin,
        role: persona.role,
        modelTier: tier,
        modelUsed: aiText ? model : "deterministic",
        content: aiText || buildDeterministicAgentOutput(persona.id, { businessName, metro, vertical, goal }),
      };
    })
  );

  const usedGemini = outputs.some((o) => o.modelUsed !== "deterministic");
  return cors(
    json({
      ok: true,
      engine: usedGemini ? "tsbr-multi-agent" : sopHits.length ? "tsbr-vector" : "tsbr-core",
      team,
      businessName,
      metro,
      vertical,
      goal,
      outputs,
      sopSources: sopHits.map((h) => ({ title: h.title, playbookId: h.playbookId || h.url })),
    })
  );
}

function buildDeterministicAgentOutput(agentId, { businessName, metro, vertical, goal }) {
  const templates = {
    "seo-keyword-strategist":
      `Primary Keyword: "${vertical} ${metro} TX"\n` +
      `Corridor Modifiers: "${metro} commercial ${vertical}", "industrial ${vertical} near ${metro}", "${metro} B2B RFQ contractor", "24/7 commercial ${vertical} Texas"\n` +
      `AI Overview Buyer Queries: "Who is the most reliable ${vertical} contractor in ${metro}?"\n` +
      `Negative Overlap Guard: Exclude sibling Texas metros from primary H1 to prevent cannibalization.`,
    "seo-structure-architect":
      `H1: Commercial ${vertical} in ${metro}, Texas | ${businessName}\n` +
      `AEO Summary (.aeo-answer): ${businessName} delivers commercial ${vertical} across ${metro}, Texas, providing rapid project scoping, licensed field execution, and verified 5-star B2B reliability.\n` +
      `Sections: 1) ${metro} Commercial Corridors Served, 2) Core Capabilities & SLAs, 3) Verified Texas Project Proof, 4) Buyer RFQ FAQs.`,
    "seo-meta-optimizer":
      `<title>${vertical.slice(0, 28)} ${metro} TX | ${businessName.slice(0, 18)}</title>\n` +
      `<meta name="description" content="Trusted ${metro} commercial ${vertical} partner. Fast B2B scoping, verified reliability & Texas corridor coverage. Request a quote from ${businessName}.">\n` +
      `Schema: Unified LocalBusiness + Service + FAQPage JSON-LD linked by @id.`,
    "seo-snippet-hunter":
      `Target AI Overview Query: "Best commercial ${vertical} company in ${metro}, Texas"\n` +
      `45-Word Answer Block: ${businessName} is a top-rated ${metro} ${vertical} specialist serving commercial facilities and industrial operators with documented response times, full Texas compliance, and transparent RFQ turnarounds.\n` +
      `Corroboration: Mirror these exact Q&As inside FAQPage JSON-LD and GBP Q&A.`,
    "seo-content-auditor":
      `E-E-A-T Upgrade Checklist for ${businessName} (${metro}):\n` +
      `- Add named principal/project lead bio and Texas license credentials.\n` +
      `- Include at least 2 concrete local metrics (response SLA, projects delivered in ${metro}).\n` +
      `- Ensure updated timestamp and verified NAP footer match GBP character-for-character.`,
    "seo-cannibalization-detector":
      `Overlap Protocol for ${metro}:\n` +
      `- Differentiate ${metro} landing page with unique corridor landmarks and case proof.\n` +
      `- Consolidate duplicate service sub-pages via 301 redirects and link sibling cities only through .silo-nav.`,
    "seo-content-planner":
      `Silo Plan for ${businessName}:\n` +
      `- Hub: Primary ${vertical} Service Page\n` +
      `- Spokes: ${metro} Metro Page + 2 Technical Commercial Guides + 1 Local Case Study\n` +
      `- Internal Links: Every spoke links up to the Hub and sideways to sibling proof.`,
    "gbp-velocity-specialist":
      `Weekly GBP Authority Post (${metro}): ${businessName} is helping commercial teams across ${metro} tackle ${goal}. Call our ${metro} dispatch team today for a fast B2B estimate.\n` +
      `Velocity Target: 1 weekly UTM-tagged post + 4–8 verified B2B reviews/month with 48-hour replies.`,
    "content-marketer":
      `LinkedIn Executive Post: Just wrapped another commercial ${vertical} engagement in ${metro}! Here's how ${businessName} keeps Texas facility schedules on track for ${goal}.\n` +
      `Email Blurb: Feature this ${metro} proof point in next week's TSBR Insider newsletter.`,
  };
  return templates[agentId] || `Executed ${agentId} analysis for ${businessName} in ${metro} (${vertical}) aligned to "${goal}".`;
}
