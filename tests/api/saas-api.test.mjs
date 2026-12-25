import assert from "node:assert/strict";
import path from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = path.resolve(import.meta.dirname, "..", "..");

const authMod = await import(pathToFileURL(path.join(ROOT, "functions/api/saas/_auth.js")).href);
const auditMod = await import(pathToFileURL(path.join(ROOT, "functions/api/saas/audit-run.js")).href);
const planMod = await import(pathToFileURL(path.join(ROOT, "functions/api/saas/plan-generate.js")).href);
const debugMod = await import(pathToFileURL(path.join(ROOT, "functions/api/saas/debug-trace.js")).href);
const workerMod = await import(pathToFileURL(path.join(ROOT, "functions/api/saas/worker-dispatch.js")).href);
const verifyMod = await import(pathToFileURL(path.join(ROOT, "functions/api/saas/verify-deliverable.js")).href);

const TEST_CODE = "TSBR-TEST-CODE-99";
const mockEnv = {
  TSBR_SAAS_ACCESS_CODE: TEST_CODE,
};

function authedPost(endpoint, body, code = TEST_CODE) {
  const headers = { "Content-Type": "application/json" };
  if (code) headers["X-TSBR-Access-Code"] = code;
  return new Request(`https://tsbrenterprises.com${endpoint}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

// 1. Auth rejects missing/wrong access code with 401
{
  const res = await auditMod.onRequestPost({
    request: authedPost("/api/saas/audit-run", { businessName: "Apex Steel" }, "WRONG"),
    env: mockEnv,
  });
  assert.equal(res.status, 401, "Expected 401 for invalid access code");
}

// 2. Tenant slug sanitization enforces tenant-<slug> format
{
  const ns = authMod.toTenantNamespace("Apex Steel & Contracting (Houston TX)!!");
  assert.match(ns, /^tenant-[a-z0-9-]+$/);
  assert.ok(!ns.includes("internal-sops"));
}

// 3. POST /api/saas/audit-run returns 5-pillar score + 15-point audit spec
{
  const res = await auditMod.onRequestPost({
    request: authedPost("/api/saas/audit-run", {
      businessName: "Lone Star Industrial HVAC",
      website: "https://tsbrenterprises.com",
      metro: "Houston",
      vertical: "Commercial HVAC & Mechanical",
      gbpClaimed: true,
      reviewCount: 14,
      postsPerMonth: 1,
      hasSchema: false,
      aiOverviewCited: false,
      bottleneck: "Stuck on page 2 in Houston Energy Corridor Map Pack",
    }),
    env: mockEnv,
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.ok(data.overallScore >= 0 && data.overallScore <= 100);
  assert.equal(Object.keys(data.pillars).length, 5);
  assert.ok(data.tenantNamespace.startsWith("tenant-"));
  assert.ok(Array.isArray(data.priorityActions) && data.priorityActions.length >= 3);
  assert.ok(data.executiveSpec.length > 60);
}

// 4. POST /api/saas/plan-generate produces 3-phase 90-day sprint tasks with verification checks
{
  const res = await planMod.onRequestPost({
    request: authedPost("/api/saas/plan-generate", {
      businessName: "Lone Star Industrial HVAC",
      metro: "Houston",
      vertical: "Commercial HVAC & Mechanical",
      overallScore: 48,
      weakPillars: ["GBP Velocity", "AI Overview Readiness"],
    }),
    env: mockEnv,
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.equal(data.phases.length, 3);
  for (const phase of data.phases) {
    assert.ok(phase.tasks.length >= 2);
    for (const t of phase.tasks) {
      assert.ok(t.title && t.verificationCheck, "Every task must include a verification check");
    }
  }
}

// 5. POST /api/saas/debug-trace produces 4-phase systematic debugging report
{
  const res = await debugMod.onRequestPost({
    request: authedPost("/api/saas/debug-trace", {
      businessName: "Metroplex Fabrication Co",
      metro: "Arlington / DFW",
      symptom: "Dropped from #2 to #11 in Google Maps after updating suite number",
      recentChanges: "Changed address suite and added tracking phone number",
    }),
    env: mockEnv,
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.equal(data.phases.length, 4);
  assert.ok(data.likelyRootCause.length > 20);
  assert.ok(Array.isArray(data.recoverySteps) && data.recoverySteps.length >= 3);
}

// 6. POST /api/saas/worker-dispatch returns 3 parallel deliverables (GBP post, FAQ JSON-LD, review script)
{
  const res = await workerMod.onRequestPost({
    request: authedPost("/api/saas/worker-dispatch", {
      businessName: "Lone Star Industrial HVAC",
      metro: "Houston",
      vertical: "Commercial HVAC & Mechanical",
      focusTopic: "Emergency chiller repair for Energy Corridor commercial plants",
    }),
    env: mockEnv,
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.ok(data.deliverables.gbpPost.length > 40);
  assert.ok(data.deliverables.faqSchema["@type"] === "FAQPage");
  assert.ok(data.deliverables.reviewScript.length > 40);
}

// 7. POST /api/saas/verify-deliverable validates HTML payload cleanly
{
  const res = await verifyMod.onRequestPost({
    request: authedPost("/api/saas/verify-deliverable", {
      url: "https://example.com/houston-hvac",
      htmlSample:
        '<!doctype html><html><head><title>Houston Commercial HVAC | Lone Star</title>' +
        '<meta name="description" content="Commercial HVAC service across Houston Energy Corridor.">' +
        '<link rel="canonical" href="https://example.com/houston-hvac">' +
        '<script type="application/ld+json">{"@context":"https://schema.org","@type":"LocalBusiness","name":"Lone Star","telephone":"(713) 555-0100"}</script>' +
        '</head><body><h1>Houston Commercial HVAC Contractor</h1><p class="aeo-answer">Lone Star provides 24/7 commercial HVAC and chiller service across Houston.</p></body></html>',
      expectedMetro: "Houston",
    }),
    env: mockEnv,
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.ok, true);
  assert.equal(data.passed, true);
  assert.ok(data.checks.every((c) => c.passed));
}

console.log("SAAS_API_TESTS_PASSED (7/7)");
