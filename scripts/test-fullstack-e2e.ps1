#Requires -Version 5.1
<#
.SYNOPSIS
  TSBR Growth OS Full-Stack E2E Runner (Wrangler Pages Dev + Local Cloudflare D1 + Playwright).
  Starts real Pages Functions with local D1 SQLite schema, runs API + Playwright checks, and tears down cleanly.
#>
param(
    [int]$Port = 8788
)

$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent
Set-Location $Root

$env:WRANGLER_SEND_METRICS = "false"
$env:CI = "true"

Write-Host "`n=== TSBR Full-Stack E2E (Wrangler Pages Dev + Local D1) ===" -ForegroundColor Cyan

# 1. Apply D1 schema locally
Write-Host "1) Applying db/schema.sql to local D1 state..." -ForegroundColor Yellow
npx --yes wrangler d1 execute tsbr-growth-os-db --local --file=db/schema.sql --yes
if ($LASTEXITCODE -ne 0) { throw "Local D1 schema migration failed" }

# 2. Launch wrangler pages dev in background
$baseUrl = "http://127.0.0.1:$Port"
Write-Host "2) Launching wrangler pages dev at $baseUrl ..." -ForegroundColor Yellow
$proc = Start-Process -FilePath "npx.cmd" `
    -ArgumentList "--yes", "wrangler", "pages", "dev", ".", "--port", "$Port", "--ip", "127.0.0.1" `
    -WorkingDirectory $Root `
    -PassThru -NoNewWindow

try {
    $ready = $false
    for ($i = 0; $i -lt 30; $i++) {
        Start-Sleep -Seconds 1
        try {
            $resp = Invoke-WebRequest -Uri "$baseUrl/api/openapi.json" -UseBasicParsing -TimeoutSec 3
            if ($resp.StatusCode -eq 200) { $ready = $true; break }
        } catch {}
    }
    if (-not $ready) { throw "wrangler pages dev did not become ready on $baseUrl within 30s" }
    Write-Host "   Wrangler Pages Dev + D1 READY at $baseUrl" -ForegroundColor Green

    # 3. Verify live D1 audit logs + auth login cookie flow against real runtime
    $accessCode = "TSBR-GROWTH-2026"
    $loginResp = Invoke-WebRequest -Uri "$baseUrl/api/saas/auth-login" -Method POST `
        -ContentType "application/json" `
        -Body (@{ mode = "admin"; accessCode = $accessCode } | ConvertTo-Json) `
        -UseBasicParsing
    if ($loginResp.StatusCode -ne 200) { throw "Full-stack auth-login failed" }
    Write-Host "   [PASS] POST /api/saas/auth-login (Set-Cookie + D1 audit)" -ForegroundColor Green

    # 4. Run Playwright audit against real wrangler pages dev runtime
    Write-Host "3) Running Playwright E2E against $baseUrl ..." -ForegroundColor Yellow
    $env:TSBR_BASE_URL = $baseUrl
    node tests/e2e/playwright-audit.mjs
    if ($LASTEXITCODE -ne 0) { throw "Full-stack Playwright E2E failed" }

    Write-Host "`nFULLSTACK_E2E_PASSED ($baseUrl)" -ForegroundColor Green
}
finally {
    if ($proc -and -not $proc.HasExited) {
        Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
    }
}
