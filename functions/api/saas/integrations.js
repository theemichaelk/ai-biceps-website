/**
 * TSBR Growth OS Live Antigravity CLI, TSBR CLI, OpenAPI & Automation Integrations Status Endpoint
 * GET /api/saas/integrations
 */

import { cors, describePineconeStats, json, requireSaasAuth } from "./_auth.js";
import { describeLlmProviders, isSafeAgyBridgeUrl } from "./_llm_router.js";
import { CLI_CATALOGS, CLI_COMMANDS } from "./cli-exec.js";
import { SUPPORTED_WEBHOOK_EVENTS } from "./webhooks.js";
import { SOCIAL_CHANNELS_CATALOG } from "./social-connect.js";
import { TEXAS_GRID_TEMPLATES } from "./maps-intel.js";
import { DOC_INTEL_MODES } from "./doc-intel.js";

export async function onRequestOptions(context = {}) {
  return cors(new Response(null, { status: 204 }), context.request);
}

export async function onRequestGet({ request, env }) {
  const auth = await requireSaasAuth(request, env);
  if (!auth.ok) return auth.response;

  const origin = new URL(request.url).origin || "https://tsbr-enterprises.pages.dev";
  const llm = describeLlmProviders(env, request);
  const brainStats = await describePineconeStats(env).catch(() => null);

  return cors(
    json({
      ok: true,
      origin,
      connectors: {
        antigravityCliEngine: {
          status: env && isSafeAgyBridgeUrl(env.TSBR_AGY_BRIDGE_URL) ? "bridge-live" : "local-cli-ready",
          binary: "agy",
          headlessCommand: 'agy -p "<prompt>" --output-format json --disable-slash-commands --effort low',
          bridgeScript: ".\\scripts\\tsbr-agy-bridge.ps1",
          skillPath: ".agents/skills/tsbr-antigravity-cli-engine/SKILL.md",
          fallbackChain: ["antigravity-cli", "gemini", "openrouter", "openai", "anthropic", "deterministic-fallback"],
          multimodalDelegation: ["notebook-audio-tts", "image", "flow-video", "vector-embeddings"],
        },
        cliRunner: {
          status: "live",
          endpoint: `${origin}/api/saas/cli-exec`,
          commandCount: CLI_COMMANDS.length,
          catalogCount: CLI_CATALOGS.length,
          commands: CLI_COMMANDS.map((c) => ({ name: c.name, authRequired: c.authRequired, cliSyntax: c.cliSyntax, description: c.description })),
          catalogs: CLI_CATALOGS,
        },
        cli: {
          status: "ready",
          entrypoint: "node cli/tsbr.mjs",
          windowsWrapper: ".\\scripts\\tsbr.ps1",
          commands: [
            "health",
            "commands",
            "catalog",
            "exec",
            "providers",
            "agy",
            "studio",
            "social",
            "maps",
            "doc",
            "ask",
            "search",
            "audit",
            "plan",
            "debug",
            "squad",
            "subs",
            "billing",
            "service",
            "webhook",
            "llm-config",
          ],
        },
        creativeStudio: {
          status: "live",
          endpoint: `${origin}/api/saas/studio`,
          vaultEndpoint: `${origin}/api/saas/ai-providers`,
          modes: ["notebook-audio", "infographic", "image", "flow-video", "deep-brief"],
        },
        socialConnect: {
          status: "live",
          endpoint: `${origin}/api/saas/social-connect`,
          totalChannels: SOCIAL_CHANNELS_CATALOG.length,
          channels: SOCIAL_CHANNELS_CATALOG.map((c) => ({ id: c.id, name: c.name, category: c.category })),
        },
        mapsIntel: {
          status: "live",
          endpoint: `${origin}/api/saas/maps-intel`,
          texasMetros: TEXAS_GRID_TEMPLATES.length,
          workerConfigured: Boolean(env && env.TSBR_MAPS_HARVESTER_URL),
        },
        docIntelligence: {
          status: "live",
          endpoint: `${origin}/api/saas/doc-intel`,
          modes: DOC_INTEL_MODES.map((m) => m.id),
          workerConfigured: Boolean(env && env.TSBR_OCR_WORKER_URL),
          localWorkerScript: ".\\scripts\\tsbr-ocr-worker.ps1",
        },
        openApi: {
          status: "live",
          version: "3.1.0",
          specUrl: `${origin}/api/openapi.json`,
          aiPluginUrl: `${origin}/.well-known/ai-plugin.json`,
          llmsTxtUrl: `${origin}/llms.txt`,
          llmsFullTxtUrl: `${origin}/llms-full.txt`,
        },
        webhooks: {
          status: "live",
          endpoint: `${origin}/api/saas/webhooks`,
          signatureHeader: "X-TSBR-Signature",
          signingAlgorithm: "HMAC-SHA256",
          supportedEvents: SUPPORTED_WEBHOOK_EVENTS,
          inboundWorkflows: ["run-audit", "provision-client", "create-invoice", "execute-service", "run-squad", "publish-social", "ingest-maps", "ingest-doc"],
        },
        llmRouter: llm,
        vectorBrain: {
          status: brainStats ? "live" : "fallback",
          totalVectors: brainStats ? brainStats.totalVectorCount : 0,
          namespaces: brainStats ? brainStats.namespaces.length : 0,
        },
        stripeBilling: {
          status: env && env.STRIPE_SECRET_KEY ? "stripe-live" : "hosted-live",
        },
      },
    })
  );
}
