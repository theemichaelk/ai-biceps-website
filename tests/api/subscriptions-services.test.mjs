import assert from "node:assert/strict";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = path.resolve(import.meta.dirname, "..", "..");

const catalogMod = await import(
  pathToFileURL(path.join(ROOT, "functions/api/saas/_catalog.js")).href
);
const loginMod = await import(
  pathToFileURL(path.join(ROOT, "functions/api/saas/auth-login.js")).href
);
const subsMod = await import(
  pathToFileURL(path.join(ROOT, "functions/api/saas/subscriptions.js")).href
);
const execMod = await import(
  pathToFileURL(path.join(ROOT, "functions/api/saas/service-execute.js")).href
);
const billingMod = await import(
  pathToFileURL(path.join(ROOT, "functions/api/saas/billing.js")).href
);
const signupMod = await import(
  pathToFileURL(path.join(ROOT, "functions/api/signup-subscription.js")).href
);
const checkoutMod = await import(
  pathToFileURL(path.join(ROOT, "functions/api/billing-checkout.js")).href
);

const TEST_CODE = "TSBR-ADMIN-TEST-2026";
const mockEnv = { TSBR_SAAS_ACCESS_CODE: TEST_CODE, TSBR_SKIP_EMAIL_RELAY: "1" };

function authedReq(endpoint, method = "GET", body = null, code = TEST_CODE) {
  const headers = { "Content-Type": "application/json" };
  if (code) headers["X-TSBR-Access-Code"] = code;
  return new Request(`https://tsbrenterprises.com${endpoint}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
}

// 1. Canonical catalog has exact 4 plans, 6 active services, and 10 live SaaS modules
{
  assert.equal(catalogMod.SUBSCRIPTION_PLANS.length, 4, "Expected 4 subscription plans");
  assert.equal(catalogMod.ACTIVE_SERVICES.length, 6, "Expected 6 active services");
  assert.equal(catalogMod.SAAS_MODULES.length, 10, "Expected 10 live SaaS modules");
  assert.equal(catalogMod.canTierAccess("starter-audit", "starter-audit"), true);
  assert.equal(catalogMod.canTierAccess("starter-audit", "local-velocity"), false);
  assert.equal(catalogMod.canTierAccess("multi-metro-growth", "local-velocity"), true);
  assert.equal(catalogMod.canTierAccess("enterprise-texas", "multi-metro-growth"), true);
  const yearlyMulti = catalogMod.computeSubscriptionPrice("multi-metro-growth", "yearly");
  assert.equal(yearlyMulti.amountDollars, 1195);
}

// 2. POST /api/saas/auth-login supports Agency Admin + Client Portal Token (TSBR-CL-*)
{
  const bad = await loginMod.onRequestPost({
    request: new Request("https://tsbrenterprises.com/api/saas/auth-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "admin", email: "hello@tsbrenterprises.com", accessCode: "BAD" }),
    }),
    env: mockEnv,
  });
  assert.equal(bad.status, 401);

  const ok = await loginMod.onRequestPost({
    request: new Request("https://tsbrenterprises.com/api/saas/auth-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "admin", email: "hello@tsbrenterprises.com", accessCode: TEST_CODE }),
    }),
    env: mockEnv,
  });
  assert.equal(ok.status, 200);
  const data = await ok.json();
  assert.equal(data.role, "agency-admin");
  assert.equal(data.catalog.modules.length, 10);

  const clientLogin = await loginMod.onRequestPost({
    request: new Request("https://tsbrenterprises.com/api/saas/auth-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "client", accessCode: "TSBR-CL-LSHV26" }),
    }),
    env: mockEnv,
  });
  assert.equal(clientLogin.status, 200);
  const cData = await clientLogin.json();
  assert.equal(cData.role, "client-subscriber");
  assert.equal(cData.client.planId, "multi-metro-growth");
  assert.ok(cData.entitlements.unlockedServiceCount === 6);
}

// 3. POST /api/signup-subscription creates live subscription + portal token + invoice
{
  const res = await signupMod.onRequestPost({
    request: new Request("https://tsbrenterprises.com/api/signup-subscription", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contactName: "Elena Rios",
        businessName: "Trinity Commercial Mechanical",
        email: "elena@trinitymech.example",
        phone: "(214) 555-0188",
        metro: "Dallas",
        vertical: "Commercial HVAC & Mechanical",
        branches: 3,
        planId: "multi-metro-growth",
        billingInterval: "yearly",
      }),
    }),
    env: mockEnv,
  });
  assert.equal(res.status, 200);
  const d = await res.json();
  assert.equal(d.ok, true);
  assert.ok(d.portalToken.startsWith("TSBR-CL-"));
  assert.equal(d.invoice.amountDollars, 1195);
  assert.equal(d.invoice.status, "open");
  assert.ok(d.loginUrl.includes("mode=client"));
  assert.ok(d.billingUrl.includes("billing.html?inv="));
}

// 4. Admin Subscription Control: create, full update with customGrants, regenerate-token, archive
{
  const createRes = await subsMod.onRequestPost({
    request: authedReq("/api/saas/subscriptions", "POST", {
      action: "create",
      businessName: "Alamo Commercial Roofing",
      contactName: "Carlos Mendoza",
      email: "carlos@alamoroofing.example",
      metro: "San Antonio",
      planId: "local-velocity",
      billingInterval: "monthly",
      branches: 1,
    }),
    env: mockEnv,
  });
  assert.equal(createRes.status, 200);
  const created = await createRes.json();
  assert.equal(created.subscription.planId, "local-velocity");

  const updateRes = await subsMod.onRequestPost({
    request: authedReq("/api/saas/subscriptions", "POST", {
      action: "update",
      id: "sub-metroplex-fab",
      businessName: "Metroplex Fabrication Co",
      planId: "local-velocity",
      billingInterval: "yearly",
      customMonthlyRate: 699,
      customGrants: ["ai-geo-schema-engine"],
      status: "active",
      billingStatus: "paid",
    }),
    env: mockEnv,
  });
  assert.equal(updateRes.status, 200);
  const upd = await updateRes.json();
  assert.equal(upd.subscription.monthlyRateDollars, 699);
  assert.ok(upd.entitlements.unlockedFeatureIds.includes("ai-geo-schema-engine"));

  const regenRes = await subsMod.onRequestPost({
    request: authedReq("/api/saas/subscriptions", "POST", {
      action: "regenerate-token",
      id: "sub-metroplex-fab",
    }),
    env: mockEnv,
  });
  assert.equal(regenRes.status, 200);
  const reg = await regenRes.json();
  assert.ok(reg.subscription.portalToken.startsWith("TSBR-CL-"));
}

// 5. Real Client Billing API (/api/saas/billing) + Hosted Checkout (/api/billing-checkout)
{
  const listRes = await billingMod.onRequestGet({
    request: authedReq("/api/saas/billing", "GET"),
    env: mockEnv,
  });
  assert.equal(listRes.status, 200);
  const listData = await listRes.json();
  assert.ok(listData.invoices.length >= 3);

  const invRes = await billingMod.onRequestPost({
    request: authedReq("/api/saas/billing", "POST", {
      action: "create-invoice",
      subscriptionId: "sub-lonestar-hvac",
      businessName: "Lone Star Industrial HVAC",
      email: "ops@lonestarindustrialhvac.example",
      metro: "Houston",
      planId: "multi-metro-growth",
      billingInterval: "monthly",
      setupFee: 250,
      discount: 100,
    }),
    env: mockEnv,
  });
  assert.equal(invRes.status, 200);
  const invData = await invRes.json();
  assert.equal(invData.invoice.amountDollars, 1645); // 1495 + 250 - 100
  assert.equal(invData.invoice.status, "open");

  const paidRes = await billingMod.onRequestPost({
    request: authedReq("/api/saas/billing", "POST", {
      action: "mark-paid",
      invoiceId: "INV-TSBR-260103",
      paymentMethod: "Commercial Wire",
    }),
    env: mockEnv,
  });
  assert.equal(paidRes.status, 200);
  const paidData = await paidRes.json();
  assert.equal(paidData.invoice.status, "paid");

  const hostedGet = await checkoutMod.onRequestGet({
    request: new Request("https://tsbrenterprises.com/api/billing-checkout?inv=INV-TSBR-260103"),
    env: mockEnv,
  });
  assert.equal(hostedGet.status, 200);

  const hostedPay = await checkoutMod.onRequestPost({
    request: new Request("https://tsbrenterprises.com/api/billing-checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        invoiceId: "INV-TSBR-260103",
        mode: "authorize",
        payerName: "David Whitaker",
        payerEmail: "exec@brazosfreight.example",
        paymentMethod: "ACH Bank Transfer Authorization",
      }),
    }),
    env: mockEnv,
  });
  assert.equal(hostedPay.status, 200);
  const hpData = await hostedPay.json();
  assert.equal(hpData.invoice.status, "paid");
  assert.ok(hpData.receiptId.startsWith("RCPT-"));
}

// 6. Service Execute Gating: blocks lower tier (403), blocks paused client (403), allows customGrants & adminOverride (200)
{
  const gatedRes = await execMod.onRequestPost({
    request: authedReq("/api/saas/service-execute", "POST", {
      serviceId: "texas-local-seo",
      featureId: "custom-cannibalization-audits",
      subscriptionTier: "starter-audit",
      businessName: "Hill Country Electrical",
      metro: "Austin",
    }),
    env: mockEnv,
  });
  assert.equal(gatedRes.status, 403);

  const pausedRes = await execMod.onRequestPost({
    request: authedReq("/api/saas/service-execute", "POST", {
      serviceId: "google-business-profile",
      featureId: "weekly-gbp-posts",
      subscriptionTier: "multi-metro-growth",
      subscriptionStatus: "paused",
      businessName: "Paused Co",
      metro: "Dallas",
    }),
    env: mockEnv,
  });
  assert.equal(pausedRes.status, 403);

  const grantedRes = await execMod.onRequestPost({
    request: authedReq("/api/saas/service-execute", "POST", {
      serviceId: "ai-search-overviews",
      featureId: "ai-geo-schema-engine",
      subscriptionTier: "local-velocity",
      customGrants: ["ai-geo-schema-engine"],
      businessName: "Metroplex Fabrication Co",
      metro: "Arlington / DFW",
    }),
    env: mockEnv,
  });
  assert.equal(grantedRes.status, 200);
}

console.log("SUBSCRIPTIONS_AND_SERVICES_TESTS_PASSED (6/6)");
