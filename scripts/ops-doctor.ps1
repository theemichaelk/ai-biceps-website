#Requires -Version 5.1
<#
.SYNOPSIS
  TSBR Enterprises & TSBR Growth OS — One-Command Dev/Ops Health Doctor.
  Checks: (1) Local 7-gate TSBR verification suite (+ optional Playwright E2E),
  (2) Live TSBR Vector Brain stats & live Admin/Subscriptions/Billing/Public APIs,
  (3) Live Cloudflare Pages security boundaries (private paths must return 404).
#>
param(
    [string]$LiveBase = "https://tsbr-enterprises.pages.dev",
    [switch]$IncludePlaywright
)

$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent
Set-Location $Root

Write-Host "`n=============================================" -ForegroundColor Cyan
Write-Host "  TSBR Growth OS — Dev/Ops Health Doctor" -ForegroundColor Cyan
Write-Host "=============================================" -ForegroundColor Cyan

# Load .env
$envMap = @{}
$envFile = Join-Path $Root ".env"
if (Test-Path $envFile) {
    Get-Content $envFile | ForEach-Object {
        if ($_ -match '^\s*([^#=]+?)\s*=\s*(.+)$') {
            $envMap[$Matches[1].Trim()] = $Matches[2].Trim().Trim('"').Trim("'")
        }
    }
}

Write-Host "`n[1/3] Running Local Verification Gates..." -ForegroundColor Yellow
if ($IncludePlaywright) {
    & (Join-Path $PSScriptRoot "run-all-tests.ps1") -IncludePlaywright
} else {
    & (Join-Path $PSScriptRoot "run-all-tests.ps1")
}
if ($LASTEXITCODE -ne 0) { throw "Local verification gates failed" }

Write-Host "`n[2/3] Checking Live TSBR Vector Brain & Live Cloudflare Endpoints..." -ForegroundColor Yellow
$code = $envMap["TSBR_SAAS_ACCESS_CODE"]
$headers = @{ "X-TSBR-Access-Code" = $code; "User-Agent" = "TSBR-Ops-Doctor/2.0" }

$stats = Invoke-RestMethod -Uri "$LiveBase/api/saas/knowledge-search" -Headers $headers -Method GET -TimeoutSec 20
Write-Host "  TSBR Vector Brain: $($stats.totalVectorCount) vectors across $($stats.namespaces.Count) namespaces" -ForegroundColor Green
foreach ($ns in $stats.namespaces) {
    Write-Host ("    - {0,-38} {1} vectors" -f $ns.name, $ns.vectorCount) -ForegroundColor DarkGray
}

$search = Invoke-RestMethod -Uri "$LiveBase/api/search?q=Houston+Map+Pack&topK=3" -Method GET -TimeoutSec 20
Write-Host "  Live /api/search: OK (source=$($search.source), count=$($search.count))" -ForegroundColor Green

$subs = Invoke-RestMethod -Uri "$LiveBase/api/saas/subscriptions" -Headers $headers -Method GET -TimeoutSec 20
Write-Host "  Live /api/saas/subscriptions: OK (count=$($subs.count), plans=$($subs.catalog.plans.Count), services=$($subs.catalog.services.Count))" -ForegroundColor Green

$bill = Invoke-RestMethod -Uri "$LiveBase/api/saas/billing" -Headers $headers -Method GET -TimeoutSec 20
Write-Host "  Live /api/saas/billing: OK (invoices=$($bill.invoices.Count), collected=`$$($bill.summary.totalCollectedDollars))" -ForegroundColor Green

$hosted = Invoke-RestMethod -Uri "$LiveBase/api/billing-checkout?inv=INV-TSBR-260103" -Method GET -TimeoutSec 20
Write-Host "  Live /api/billing-checkout: OK (invoice=$($hosted.invoice.id), unlockedModules=$($hosted.entitlements.unlockedModuleCount))" -ForegroundColor Green

$cliExec = Invoke-RestMethod -Uri "$LiveBase/api/saas/cli-exec" -Method GET -TimeoutSec 20
Write-Host "  Live /api/saas/cli-exec: OK (commands=$($cliExec.counts.commands), catalogs=$($cliExec.counts.catalogs))" -ForegroundColor Green

$openapi = Invoke-RestMethod -Uri "$LiveBase/api/openapi.json" -Method GET -TimeoutSec 20
Write-Host "  Live /api/openapi.json: OK (openapi=$($openapi.openapi), title=$($openapi.info.title))" -ForegroundColor Green

$integ = Invoke-RestMethod -Uri "$LiveBase/api/saas/integrations" -Headers $headers -Method GET -TimeoutSec 20
Write-Host "  Live /api/saas/integrations: OK (llm=$($integ.connectors.llmRouter.primary), cliCommands=$($integ.connectors.cliRunner.commandCount), agy=$($integ.connectors.antigravityCliEngine.status))" -ForegroundColor Green

$social = Invoke-RestMethod -Uri "$LiveBase/api/saas/social-connect" -Headers $headers -Method GET -TimeoutSec 20
Write-Host "  Live /api/saas/social-connect: OK (channels=$($social.totalChannels), connected=$($social.connectedCount))" -ForegroundColor Green

$maps = Invoke-RestMethod -Uri "$LiveBase/api/saas/maps-intel" -Headers $headers -Method GET -TimeoutSec 20
Write-Host "  Live /api/saas/maps-intel: OK (metros=$($maps.templates.Count), sampleLeads=$($maps.sampleDataset.summary.totalIngested), hot=$($maps.sampleDataset.summary.hotProspects), spam=$($maps.sampleDataset.summary.spamSuspectCount))" -ForegroundColor Green

$doc = Invoke-RestMethod -Uri "$LiveBase/api/saas/doc-intel" -Headers $headers -Method GET -TimeoutSec 20
Write-Host "  Live /api/saas/doc-intel: OK (modes=$($doc.modes.Count), sampleScore=$($doc.sampleResult.gbpReadinessScore)/100, metro=$($doc.sampleResult.nap.metro))" -ForegroundColor Green

$alogs = Invoke-RestMethod -Uri "$LiveBase/api/saas/audit-logs?limit=10" -Headers $headers -Method GET -TimeoutSec 20
Write-Host "  Live /api/saas/audit-logs: OK (d1Connected=$($alogs.d1Connected), count=$($alogs.count), errors=$($alogs.errorCount))" -ForegroundColor Green

foreach ($pub in @("/", "/app/", "/app/admin", "/app/billing", "/favicon.ico", "/llms.txt", "/.well-known/ai-plugin.json")) {
    $resp = Invoke-WebRequest -Uri "$LiveBase$pub" -UseBasicParsing -TimeoutSec 15
    if ($resp.StatusCode -ne 200) { throw "Unexpected status $($resp.StatusCode) for $pub" }
    Write-Host "  OK $pub -> HTTP 200" -ForegroundColor Green
}

Write-Host "`n[3/3] Checking Security Boundary (private paths must 404)..." -ForegroundColor Yellow
foreach ($p in @("/.env", "/wrangler.toml", "/db/schema.sql", "/knowledge/gbp-velocity-sop.md", "/plugins/tsbr-seo-core/agents/seo-keyword-strategist.md", "/GEMINI.md", "/AGENTS.md")) {
    try {
        $null = Invoke-WebRequest -Uri "$LiveBase$p" -UseBasicParsing -TimeoutSec 15 -ErrorAction Stop
        throw "SECURITY FAILURE: $p returned HTTP 200!"
    } catch {
        $status = $_.Exception.Response.StatusCode.value__
        if ($status -ne 404) { throw "Unexpected status $status for $p" }
        Write-Host "  OK $p -> HTTP 404" -ForegroundColor Green
    }
}

Write-Host "`nOPS DOCTOR: ALL SYSTEMS 100% HEALTHY." -ForegroundColor Green
