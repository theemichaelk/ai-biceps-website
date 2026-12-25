import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const require = createRequire(import.meta.url);
const { chromium } = require(path.join(ROOT, "scripts", "node_modules", "playwright"));

const BASE = process.env.TSBR_TEST_BASE || "http://localhost:8080";
const SCREENSHOT_DIR = process.env.TSBR_SCREENSHOT_DIR || "";
const ADMIN_CODE = process.env.TSBR_TEST_ADMIN_CODE || "LOCAL-ADMIN-TEST";

const rootPages = fs.readdirSync(ROOT).filter((f) => f.endsWith(".html")).sort();
const blogPages = fs
  .readdirSync(path.join(ROOT, "blog"))
  .filter((f) => f.endsWith(".html") && f !== "index.html")
  .sort()
  .map((f) => `blog/${f}`);
const appPages = fs.existsSync(path.join(ROOT, "app"))
  ? fs
      .readdirSync(path.join(ROOT, "app"))
      .filter((f) => f.endsWith(".html"))
      .sort()
      .map((f) => `app/${f}`)
  : [];

const allPages = [...rootPages, ...blogPages, ...appPages];
const mobilePages = [
  "index.html",
  "services.html",
  "gmb-optimization.html",
  "testimonials.html",
  "arlington-tx-seo-marketing-consultant.html",
  "houston-tx-seo-marketing-consultant.html",
  "blog/gmb-velocity-system-texas.html",
  "contact.html",
  ...appPages,
];

const failures = [];
const browser = await chromium.launch({ headless: true });

async function auditViewport(pages, viewport, label) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();

  let currentRoute = "";
  page.on("pageerror", (err) => failures.push(`[${label}] ${currentRoute} pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") failures.push(`[${label}] ${currentRoute} console.error: ${msg.text()}`);
  });
  page.on("response", (res) => {
    if (res.status() >= 400 && res.url().startsWith(BASE)) {
      failures.push(`[${label}] ${currentRoute} HTTP ${res.status()}: ${res.url()}`);
    }
  });

  for (const route of pages) {
    currentRoute = route;
    await page.goto(`${BASE}/${route}`, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.waitForTimeout(180);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (overflow > 1) {
      failures.push(`[${label}] ${route} horizontal overflow: ${overflow}px`);
    }
  }
  await ctx.close();
}

await auditViewport(allPages, { width: 1440, height: 900 }, "desktop");
await auditViewport(mobilePages, { width: 390, height: 844 }, "mobile");

// Interactive E2E: Homepage Search + Ask TSBR AI + Pricing-to-Contact Handoff
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => failures.push(`[e2e-site] pageerror: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") failures.push(`[e2e-site] console.error: ${m.text()}`); });

  await page.goto(`${BASE}/index.html`, { waitUntil: "domcontentloaded" });
  await page.fill("#ts-quick-search-input", "Houston Map Pack");
  await page.waitForSelector("#ts-quick-search-results.is-open a.ts-search-hit", { timeout: 5000 });
  await page.click("#ts-quick-search-results .ts-search-ask-row");
  await page.waitForSelector("#ts-ai-overlay.is-open .ts-ai-cite", { timeout: 5000 });
  const cites = await page.locator("#ts-ai-messages .ts-ai-cite").count();
  if (cites < 1) failures.push("[e2e-site] Ask TSBR AI returned 0 citations");
  await page.keyboard.press("Escape");

  // Pricing Yearly toggle -> Contact Plan Banner -> Live Self-Serve Subscription Sign-Up
  await page.locator("#pricing").scrollIntoViewIfNeeded();
  await page.click('[data-billing-mode="yearly"]');
  const yearlyHref = await page.locator('[data-plan-cta="multi-metro-growth"]').getAttribute("href");
  if (!yearlyHref || !yearlyHref.includes("billing=yearly")) {
    failures.push(`[e2e-site] Pricing CTA did not update to yearly billing: ${yearlyHref}`);
  } else {
    await page.goto(`${BASE}/${yearlyHref}`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("#ts-plan-banner", { state: "visible", timeout: 5000 });
    await page.fill('input[name="name"]', "Elena Rios");
    await page.fill('#contact-business', "Trinity Commercial Mechanical");
    await page.fill('input[name="email"]', "elena@trinitymech.example");
    await page.fill('input[name="phone"]', "(214) 555-0188");
    await page.selectOption('select[name="city"]', "Dallas");
    await page.click("#contact-submit-btn");
    await page.waitForSelector(".ts-form-status code", { timeout: 6000 });
    const payHref = await page.locator('.ts-form-status a[href*="billing.html"]').getAttribute("href");
    if (!payHref) {
      failures.push("[e2e-site] Subscription signup did not return live billing.html link");
    } else {
      await page.goto(`${BASE}/${payHref}`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("#bill-pay-submit", { state: "visible", timeout: 6000 });
      await page.click("#bill-pay-submit");
      await page.waitForSelector("#bill-receipt-box.is-visible .saas-deliverable-card", { timeout: 6000 });
      if (SCREENSHOT_DIR) {
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, "saas-client-billing-paid.png"), fullPage: false });
      }
    }
  }
  await ctx.close();
}

// Interactive E2E: TSBR Growth OS SaaS (/app) + Admin Login Dashboard
if (appPages.length > 0) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => failures.push(`[e2e-saas] pageerror: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") failures.push(`[e2e-saas] console.error: ${m.text()}`); });
  page.on("response", (r) => {
    if (r.status() >= 400 && r.url().startsWith(BASE)) failures.push(`[e2e-saas] HTTP ${r.status()}: ${r.url()}`);
  });

  // 1. Admin Login Dashboard + Executive Shell + Client Subscriptions + Active Services + Embedded /app/ Workspace
  if (appPages.includes("app/admin.html")) {
    await page.goto(`${BASE}/app/admin.html`, { waitUntil: "domcontentloaded" });
    await page.fill("#admin-code", ADMIN_CODE);
    await page.click("#admin-login-submit");
    await page.waitForSelector("#admin-console", { state: "visible", timeout: 8000 });

    // Verify Executive Dashboard Shell (Overview: 4 sparkline KPIs, SVG revenue chart, range switch, table toggle, sidebar rail)
    await page.waitForSelector("#tab-overview.is-active .exec-kpi-card", { timeout: 5000 });
    await page.waitForSelector("#exec-chart-stage .exec-chart-svg", { timeout: 5000 });
    await page.waitForSelector("#exec-orders-body tr", { timeout: 5000 });
    if (SCREENSHOT_DIR) {
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "saas-admin-overview.png"), fullPage: false });
    }
    await page.click('#exec-range-group button[data-range="90d"]');
    await page.click("#exec-chart-view-table");
    await page.waitForSelector("#exec-chart-table-wrap table", { state: "visible", timeout: 3000 });
    await page.click("#exec-chart-view-chart");
    await page.click("#exec-collapse-btn");
    await page.waitForTimeout(120);
    await page.click("#exec-collapse-btn");

    // Switch to Subscriptions & Control tab and provision a new client subscription
    await page.click('[data-admin-tab="subscriptions"]');
    await page.waitForSelector("#sub-biz", { state: "visible", timeout: 5000 });
    await page.fill("#sub-biz", "Alamo Industrial Roofing");
    await page.fill("#sub-email", "ops@alamoroofing.example");
    await page.selectOption("#sub-plan", "multi-metro-growth");
    await page.click("#admin-sub-submit");
    await page.waitForSelector("#admin-sub-result.is-visible .saas-deliverable-card", { timeout: 8000 });
    if (SCREENSHOT_DIR) {
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "saas-admin-subscriptions.png"), fullPage: false });
    }

    // Open Manage Subscription Modal & verify Admin Control
    await page.locator('#admin-roster-body [data-manage-client]').first().click();
    await page.waitForSelector("#admin-edit-modal.is-open", { timeout: 5000 });
    await page.click("#edit-modal-close");

    // Switch to Tab 2 (Client Billing & Invoices), create a live invoice, and verify
    await page.click('[data-admin-tab="billing"]');
    await page.waitForSelector("#admin-bill-submit", { state: "visible", timeout: 5000 });
    await page.click("#admin-bill-submit");
    await page.waitForSelector("#admin-bill-result.is-visible .saas-deliverable-card", { timeout: 8000 });
    if (SCREENSHOT_DIR) {
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "saas-admin-billing.png"), fullPage: false });
    }

    // Switch to Tab 3 (Active Services) and execute a live service deliverable
    await page.click('[data-admin-tab="services"]');
    await page.waitForSelector("#admin-services-grid [data-exec-service]", { timeout: 5000 });
    await page.locator("#admin-services-grid [data-exec-service]").first().click();
    await page.waitForSelector("#svc-exec-output.is-visible .saas-deliverable-card", { timeout: 8000 });
    if (SCREENSHOT_DIR) {
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "saas-admin-services.png"), fullPage: false });
    }

    // Switch to Tab 3.5 (AI Creative Studio & Provider Vault) and verify Infographic + Audio + Provider Ping
    await page.click('[data-admin-tab="studio"]');
    await page.waitForSelector("#studio-form", { state: "visible", timeout: 5000 });
    await page.click("#studio-ping-btn");
    await page.waitForSelector("#studio-ping-output.is-visible .saas-deliverable-card", { timeout: 8000 });
    await page.click("#studio-run-btn");
    await page.waitForSelector("#studio-infographic-canvas svg", { timeout: 8000 });
    if (SCREENSHOT_DIR) {
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "saas-admin-studio.png"), fullPage: false });
    }

    // Switch to Tab 3.6 (Map Pack Harvester & GBP Intelligence Engine)
    await page.click('[data-admin-tab="maps-intel"]');
    await page.waitForSelector("#maps-leads-body tr", { timeout: 6000 });
    await page.click("#maps-grid-submit");
    await page.waitForSelector("#maps-grid-output.is-visible .saas-deliverable-card", { timeout: 8000 });
    await page.click("#maps-ingest-submit");
    await page.waitForSelector("#maps-ingest-status.is-visible .saas-deliverable-card", { timeout: 8000 });
    await page.click('#maps-filter-chips button[data-maps-filter="spam"]');
    await page.click('#maps-filter-chips button[data-maps-filter="all"]');
    if (SCREENSHOT_DIR) {
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "saas-admin-maps.png"), fullPage: false });
    }

    // Switch to Tab 3.7 (TSBR Document Intelligence & OCR Engine v2)
    await page.click('[data-admin-tab="doc-intel"]');
    await page.waitForSelector("#doc-nap-card strong", { state: "visible", timeout: 6000 });
    await page.click('#doc-mode-tabs button[data-doc-mode="table-extract"]');
    await page.selectOption("#doc-compare-client", { index: 1 });
    await page.click("#doc-submit-btn");
    await page.waitForSelector("#doc-drift-box", { state: "visible", timeout: 5000 });
    await page.click('#doc-view-tabs button[data-doc-view="tables"]');
    await page.click('#doc-view-tabs button[data-doc-view="markdown"]');
    if (SCREENSHOT_DIR) {
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "saas-admin-doc-intel.png"), fullPage: false });
    }

    // Switch to Tab 4 (Embedded /app/ Growth OS Workspace) and verify live iframe + URL badge
    await page.click('[data-admin-tab="growth-os"]');
    await page.waitForSelector("#admin-growth-os-frame", { state: "visible", timeout: 5000 });
    const embedUrlText = await page.locator("#admin-embed-url").textContent();
    if (!embedUrlText || !embedUrlText.includes("/app/")) {
      failures.push(`[e2e-saas] Embedded /app/ URL badge missing /app/: ${embedUrlText}`);
    }
    await page.waitForTimeout(350);
    if (SCREENSHOT_DIR) {
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "saas-admin-embedded-app.png"), fullPage: false });
    }

    // Switch to Tab 5 (Antigravity CLI & Automations Hub) and execute Live CLI Command + Webhook test
    await page.click('[data-admin-tab="integrations"]');
    await page.waitForSelector("#int-config-code", { state: "visible", timeout: 5000 });
    await page.click('[data-int-cfg="openai"]');
    await page.click("#int-cli-run-btn");
    await page.waitForSelector("#int-cli-output.is-visible .saas-deliverable-card", { timeout: 8000 });
    await page.click("#int-wh-test-btn");
    await page.waitForSelector("#int-wh-output.is-visible .saas-deliverable-card", { timeout: 8000 });
    // Verify 16-Platform Social Connect Hub + Multi-Channel Social Publisher
    const socialCardCount = await page.locator("#social-connect-grid .social-channel-card").count();
    if (socialCardCount !== 16) {
      failures.push(`[e2e-saas] Expected 16 social cards, found ${socialCardCount}`);
    }
    await page.click("#social-select-all-btn");
    await page.click("#social-pub-preview-btn");
    await page.waitForSelector("#social-pub-output.is-visible .saas-deliverable-card", { timeout: 8000 });
    if (SCREENSHOT_DIR) {
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "saas-admin-integrations.png"), fullPage: false });
    }

    // Switch to Tab 6 (Audit & Logs — Cloudflare D1 ACID Observability)
    await page.click('[data-admin-tab="audit-logs"]');
    await page.waitForSelector("#audit-logs-body tr", { state: "visible", timeout: 5000 });
    const auditRows = await page.locator("#audit-logs-body tr").count();
    if (auditRows < 1) {
      failures.push("[e2e-saas] Expected at least 1 audit log row in #tab-audit-logs");
    }
    if (SCREENSHOT_DIR) {
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, "saas-admin-audit-logs.png"), fullPage: false });
    }
  }

  // 2. Dashboard + Active Services Hub + Admin Knowledge Brain Search
  await page.goto(`${BASE}/app/index.html`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(250);
  await page.waitForSelector("#dash-services-grid [data-exec-service]", { timeout: 5000 });
  await page.locator("#dash-services-grid [data-exec-service]").first().click();
  await page.waitForSelector("#dash-svc-output.is-visible .saas-deliverable-card", { timeout: 8000 });
  await page.click("#kb-search-btn");
  await page.waitForSelector("#kb-output.is-visible .saas-pair-card", { timeout: 8000 });
  if (SCREENSHOT_DIR) {
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, "saas-dashboard-desktop.png"), fullPage: false });
  }

  // 3. Run 15-Point Audit Wizard
  await page.goto(`${BASE}/app/audit.html`, { waitUntil: "domcontentloaded" });
  await page.fill("#audit-business", "Lone Star Industrial HVAC");
  await page.fill("#audit-website", "https://tsbrenterprises.com");
  await page.selectOption("#audit-metro", "Houston");
  await page.selectOption("#audit-vertical", "Commercial HVAC & Mechanical");
  await page.fill("#audit-bottleneck", "Need Top-3 Map Pack in Houston Energy Corridor");
  await page.click("#audit-submit-btn");
  await page.waitForSelector("#audit-output.is-visible .saas-score-ring", { timeout: 8000 });

  // 4. Generate 90-Day Velocity Plan + Dispatch Workers
  await page.goto(`${BASE}/app/planner.html`, { waitUntil: "domcontentloaded" });
  await page.click("#plan-generate-btn");
  await page.waitForSelector("#plan-output.is-visible .saas-phase-card", { timeout: 8000 });
  await page.click("#worker-dispatch-btn");
  await page.waitForSelector("#worker-output.is-visible .saas-deliverable-card", { timeout: 8000 });

  // 5. Run 4-Phase Ranking Drop Debugger
  await page.goto(`${BASE}/app/debugger.html`, { waitUntil: "domcontentloaded" });
  await page.fill("#debug-business", "Metroplex Fabrication Co");
  await page.fill("#debug-symptom", "Dropped from #2 to #11 after suite address edit");
  await page.click("#debug-submit-btn");
  await page.waitForSelector("#debug-output.is-visible .saas-phase-card", { timeout: 8000 });

  // 6. Run Multi-Agent Squad Launcher, Cannibalization Scan & E-E-A-T Grader (/app/teams.html)
  await page.goto(`${BASE}/app/teams.html`, { waitUntil: "domcontentloaded" });
  await page.click("#team-run-btn");
  await page.waitForSelector("#team-output.is-visible .saas-deliverable-card", { timeout: 8000 });
  await page.click("#cann-scan-btn");
  await page.waitForSelector("#cann-output.is-visible .saas-pair-card", { timeout: 8000 });
  await page.click("#caudit-submit-btn");
  await page.waitForSelector("#caudit-output.is-visible .saas-score-ring", { timeout: 8000 });

  await ctx.close();

  // Mobile screenshot of Authenticated Executive Admin Dashboard + Drawer test
  if (SCREENSHOT_DIR) {
    const mctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mpage = await mctx.newPage();
    mpage.on("pageerror", (e) => failures.push(`[e2e-admin-mobile] pageerror: ${e.message}`));
    await mpage.goto(`${BASE}/app/admin.html`, { waitUntil: "domcontentloaded" });
    await mpage.fill("#admin-code", ADMIN_CODE);
    await mpage.click("#admin-login-submit");
    await mpage.waitForSelector("#tab-overview.is-active .exec-kpi-card", { timeout: 8000 });
    await mpage.waitForTimeout(250);
    const mobileOverflow = await mpage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (mobileOverflow > 2) failures.push(`[e2e-admin-mobile] horizontal overflow ${mobileOverflow}px`);
    await mpage.screenshot({ path: path.join(SCREENSHOT_DIR, "saas-admin-mobile.png"), fullPage: false });
    await mpage.click("#exec-menu-btn");
    await mpage.waitForSelector("#admin-console.is-drawer-open", { timeout: 3000 });
    await mpage.click("#exec-drawer-close");
    await mctx.close();
  }
}

await browser.close();

console.log(`Playwright audited ${allPages.length} desktop pages + ${mobilePages.length} mobile pages + site/SaaS/Admin E2E.`);
if (failures.length) {
  console.error("FAILURES:", failures.length);
  for (const f of failures) console.error("  FAIL:", f);
  process.exit(1);
}
console.log("PLAYWRIGHT_AUDIT_PASSED");
