/**
 * TSBR Growth OS OpenAPI 3.1.0 Specification Endpoint (/api/openapi.json)
 * Enables instant integration with ChatGPT Custom GPT Actions, OpenAI Agents,
 * Gemini Function Calling, LangChain, CrewAI, n8n, Zapier, Make.com, and Postman.
 */

import { cors, json } from "./saas/_auth.js";

export function buildOpenApiSpec(origin = "https://tsbr-enterprises.pages.dev") {
  const cleanOrigin = String(origin || "https://tsbr-enterprises.pages.dev").replace(/\/+$/, "");
  return {
    openapi: "3.1.0",
    info: {
      title: "TSBR Growth OS API",
      version: "2.0.0",
      description:
        "Enterprise Texas B2B Local SEO, Google Business Profile Velocity, AI Overviews GEO, Client Subscriptions, Hosted Billing, Multi-Agent Squads, Antigravity & TSBR CLI Command Runner, and Automation Webhooks API by TSBR Enterprises.",
      contact: {
        name: "TSBR Enterprises",
        email: "hello@tsbrenterprises.com",
        url: "https://tsbrenterprises.com",
      },
    },
    servers: [
      { url: cleanOrigin, description: "Active TSBR Growth OS Edge Server" },
      { url: "https://tsbr-enterprises.pages.dev", description: "TSBR Production Edge" },
    ],
    components: {
      securitySchemes: {
        TsbrAccessCode: {
          type: "apiKey",
          in: "header",
          name: "X-TSBR-Access-Code",
          description: "Agency Admin Access Code for protected /api/saas/* endpoints and CLI Command Runner.",
        },
        BearerAuth: {
          type: "http",
          scheme: "bearer",
          description: "Alternative Bearer token carrying the TSBR Access Code.",
        },
      },
    },
    paths: {
      "/api/saas/cli-exec": {
        get: {
          operationId: "listCliCommands",
          summary: "Inspect all 18 structured TSBR CLI commands and 7 catalogs (or pass ?catalog=<name>)",
          parameters: [
            { name: "catalog", in: "query", required: false, schema: { type: "string" } },
          ],
          responses: { 200: { description: "TSBR CLI command catalog or requested catalog JSON" } },
        },
        post: {
          operationId: "executeCliCommand",
          summary: "Execute any TSBR Growth OS CLI command via structured JSON (Antigravity CLI & Terminal parity)",
          security: [{ TsbrAccessCode: [] }, { BearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["command"],
                  properties: {
                    command: { type: "string" },
                    args: { type: "object" },
                  },
                },
              },
            },
          },
          responses: { 200: { description: "Structured CLI command output" } },
        },
      },
      "/api/search": {
        get: {
          operationId: "searchPublicKnowledge",
          summary: "Semantic search across TSBR public knowledge, Texas city corridors, and services",
          parameters: [
            { name: "q", in: "query", required: true, schema: { type: "string" } },
            { name: "topK", in: "query", required: false, schema: { type: "integer", default: 5 } },
          ],
          responses: { 200: { description: "Ranked search results" } },
        },
      },
      "/api/ask": {
        post: {
          operationId: "askTsbrStrategist",
          summary: "Ask TSBR Enterprises AI advisor about Texas B2B SEO, Map Pack, and plans",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["question"],
                  properties: { question: { type: "string" } },
                },
              },
            },
          },
          responses: { 200: { description: "Grounded strategy answer with citations" } },
        },
      },
      "/api/signup-subscription": {
        post: {
          operationId: "signupClientSubscription",
          summary: "Public client subscription checkout signup — creates subscription, portal token, and hosted invoice",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["businessName", "email", "planId"],
                  properties: {
                    businessName: { type: "string" },
                    contactName: { type: "string" },
                    email: { type: "string", format: "email" },
                    metro: { type: "string" },
                    planId: {
                      type: "string",
                      enum: ["starter-audit", "local-velocity", "multi-metro-growth", "enterprise-texas"],
                    },
                    billingInterval: { type: "string", enum: ["monthly", "yearly", "one-time", "custom"] },
                  },
                },
              },
            },
          },
          responses: { 200: { description: "Subscription + Portal Token + Hosted Invoice URL" } },
        },
      },
      "/api/saas/integrations": {
        get: {
          operationId: "getIntegrationStatus",
          summary: "Inspect live Antigravity CLI engine, LLM providers, CLI Command Runner, OpenAPI, and Webhook connectors",
          security: [{ TsbrAccessCode: [] }, { BearerAuth: [] }],
          responses: { 200: { description: "Live connector readiness and config templates" } },
        },
      },
      "/api/saas/audit-run": {
        post: {
          operationId: "run15PointAudit",
          summary: "Run 15-Point Texas Local SEO, 7x7 Map Pack, NAP, and AI Overview Audit",
          security: [{ TsbrAccessCode: [] }, { BearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["businessName", "metro"],
                  properties: {
                    businessName: { type: "string" },
                    website: { type: "string" },
                    metro: { type: "string" },
                    vertical: { type: "string" },
                    bottleneck: { type: "string" },
                  },
                },
              },
            },
          },
          responses: { 200: { description: "Scored 15-point audit deliverable" } },
        },
      },
      "/api/saas/plan-generate": {
        post: {
          operationId: "generate90DayPlan",
          summary: "Generate a phased 90-Day Map Pack & AI Overview Velocity Plan",
          security: [{ TsbrAccessCode: [] }, { BearerAuth: [] }],
          responses: { 200: { description: "Phased 90-day roadmap" } },
        },
      },
      "/api/saas/debug-trace": {
        post: {
          operationId: "debugRankingDrop",
          summary: "Execute 4-Phase Forensic Map Pack & Ranking Drop Debugger",
          security: [{ TsbrAccessCode: [] }, { BearerAuth: [] }],
          responses: { 200: { description: "4-phase forensic root-cause trace" } },
        },
      },
      "/api/saas/team-run": {
        post: {
          operationId: "dispatchAgentSquad",
          summary: "Dispatch a Multi-Agent SEO Squad in parallel",
          security: [{ TsbrAccessCode: [] }, { BearerAuth: [] }],
          responses: { 200: { description: "Aggregated multi-agent deliverables" } },
        },
      },
      "/api/saas/subscriptions": {
        get: {
          operationId: "listSubscriptions",
          summary: "List all active client subscriptions and 4-tier catalog",
          security: [{ TsbrAccessCode: [] }, { BearerAuth: [] }],
          responses: { 200: { description: "Subscriptions list" } },
        },
        post: {
          operationId: "manageSubscription",
          summary: "Create, update, regenerate portal token, or archive a client subscription",
          security: [{ TsbrAccessCode: [] }, { BearerAuth: [] }],
          responses: { 200: { description: "Updated subscription record" } },
        },
      },
      "/api/saas/billing": {
        get: {
          operationId: "listInvoices",
          summary: "List client billing invoices and collected/open MRR summary",
          security: [{ TsbrAccessCode: [] }, { BearerAuth: [] }],
          responses: { 200: { description: "Invoice ledger" } },
        },
        post: {
          operationId: "manageBilling",
          summary: "Create live invoice + hosted/Stripe checkout link, mark paid/overdue, or refund",
          security: [{ TsbrAccessCode: [] }, { BearerAuth: [] }],
          responses: { 200: { description: "Invoice record and payment link" } },
        },
      },
      "/api/saas/service-execute": {
        post: {
          operationId: "executeActiveService",
          summary: "Execute any of the 6 Active TSBR Services with subscription tier enforcement",
          security: [{ TsbrAccessCode: [] }, { BearerAuth: [] }],
          responses: { 200: { description: "Service execution deliverable" } },
        },
      },
      "/api/saas/webhooks": {
        get: {
          operationId: "listWebhooks",
          summary: "List registered outbound automation webhooks and supported event types",
          security: [{ TsbrAccessCode: [] }, { BearerAuth: [] }],
          responses: { 200: { description: "Webhook registry" } },
        },
        post: {
          operationId: "manageOrTriggerWebhook",
          summary: "Register/test/emit HMAC-SHA256 webhooks OR invoke inbound automation workflows",
          security: [{ TsbrAccessCode: [] }, { BearerAuth: [] }],
          responses: { 200: { description: "Webhook dispatch or inbound workflow result" } },
        },
      },
      "/api/saas/ai-providers": {
        get: {
          operationId: "getAiProviderVault",
          summary: "Inspect live Gemini, OpenRouter, and fal.ai provider readiness, BYOK headers, and model arsenal",
          security: [{ TsbrAccessCode: [] }, { BearerAuth: [] }],
          responses: { 200: { description: "Provider vault status and model catalog" } },
        },
        post: {
          operationId: "testAiProviders",
          summary: "Live connectivity ping across Google Gemini, OpenRouter, and fal.ai",
          security: [{ TsbrAccessCode: [] }, { BearerAuth: [] }],
          responses: { 200: { description: "Per-provider live latency & HTTP health" } },
        },
      },
      "/api/saas/studio": {
        post: {
          operationId: "runMultimodalCreativeStudio",
          summary: "Run Notebook Audio Overview (Gemini TTS), Notebook Infographic Maker, Nano Banana/fal.ai Image, Google Flow Video, or Gemini 4 Deep Brief",
          security: [{ TsbrAccessCode: [] }, { BearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["mode"],
                  properties: {
                    mode: { type: "string", enum: ["notebook-audio", "infographic", "image", "flow-video", "flow-video-poll", "deep-brief"] },
                    businessName: { type: "string" },
                    metro: { type: "string" },
                    topic: { type: "string" },
                    sourceNotes: { type: "string" },
                    model: { type: "string" },
                  },
                },
              },
            },
          },
          responses: { 200: { description: "Generated multimodal creative deliverable" } },
        },
      },
      "/api/saas/social-connect": {
        get: {
          operationId: "listSocialConnections",
          summary: "List all 16 supported social platforms and live agency/client connection status",
          security: [{ TsbrAccessCode: [] }, { BearerAuth: [] }],
          responses: { 200: { description: "16-channel social connect registry" } },
        },
        post: {
          operationId: "manageOrPublishSocial",
          summary: "Connect, verify, disconnect, or AI-adapt & publish across any of the 16 social platforms",
          security: [{ TsbrAccessCode: [] }, { BearerAuth: [] }],
          responses: { 200: { description: "Social connect or multi-channel publish result" } },
        },
      },
      "/api/saas/maps-intel": {
        get: {
          operationId: "getMapsIntelStatus",
          summary: "Get Texas 7x7 corridor grid templates, worker readiness, and recent harvested Map Pack intelligence",
          security: [{ TsbrAccessCode: [] }, { BearerAuth: [] }],
          responses: { 200: { description: "Texas grid templates and recent harvested intelligence" } },
        },
        post: {
          operationId: "runMapsIntelAction",
          summary: "Generate 7x7 geo-grids, ingest & score CSV/JSON Maps exports, detect Map Pack spam, analyze Top-3 gaps, or trigger worker jobs",
          security: [{ TsbrAccessCode: [] }, { BearerAuth: [] }],
          responses: { 200: { description: "Scored leads, spam flags, grid plan, or competitor teardown" } },
        },
      },
      "/api/saas/doc-intel": {
        get: {
          operationId: "getDocIntelStatus",
          summary: "Get TSBR Document Intelligence & OCR modes, accepted MIME types, worker status, and recent snapshots",
          security: [{ TsbrAccessCode: [] }, { BearerAuth: [] }],
          responses: { 200: { description: "Document Intelligence capabilities and recent parsed snapshots" } },
        },
        post: {
          operationId: "parseDocumentOrOcr",
          summary: "Parse uploaded PDFs/images or HTTPS documents into reading-order Markdown, tables, OCR text, and Texas B2B NAP entities synced to Vector Brain",
          security: [{ TsbrAccessCode: [] }, { BearerAuth: [] }],
          responses: { 200: { description: "Structured Markdown, extracted NAP, GBP readiness score, and Vector Brain sync status" } },
        },
      },
      "/api/saas/audit-logs": {
        get: {
          operationId: "listAuditLogs",
          summary: "Query Cloudflare D1 ACID audit trail and webhook delivery telemetry",
          security: [{ TsbrAccessCode: [] }, { BearerAuth: [] }],
          responses: { 200: { description: "Audit log stream and D1 status" } },
        },
        post: {
          operationId: "recordOrReplayAuditLog",
          summary: "Record an agency audit event or replay a logged webhook delivery",
          security: [{ TsbrAccessCode: [] }, { BearerAuth: [] }],
          responses: { 200: { description: "Audit log entry recorded or webhook replayed" } },
        },
      },
      "/api/saas/auth-logout": {
        post: {
          operationId: "logoutSession",
          summary: "Clear signed HttpOnly tsbr_session JWT cookie",
          responses: { 200: { description: "Session cleared" } },
        },
      },
      "/api/stripe-webhook": {
        post: {
          operationId: "handleStripeWebhook",
          summary: "Verify Stripe-Signature HMAC-SHA256 webhook and settle invoices/subscriptions in Cloudflare D1",
          responses: { 200: { description: "Stripe event verified and processed" } },
        },
      },
    },
  };
}

export async function onRequestOptions() {
  return cors(new Response(null, { status: 204 }));
}

export async function onRequestGet({ request }) {
  const origin = new URL(request.url).origin || "https://tsbr-enterprises.pages.dev";
  return cors(json(buildOpenApiSpec(origin)));
}
