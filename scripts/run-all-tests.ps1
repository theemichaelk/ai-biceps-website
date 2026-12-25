#Requires -Version 5.1
<#
.SYNOPSIS
  TSBR Verification-Before-Completion Gate for TSBR Enterprises & TSBR Growth OS.
#>
param(
    [switch]$IncludePlaywright
)

$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent
Set-Location $Root

Write-Host "`n=== TSBR Growth OS Verification Gate ===" -ForegroundColor Cyan

Write-Host "[1/7] JS syntax checks..." -ForegroundColor DarkGray
$jsFiles = @("js\site.js") + (Get-ChildItem -Path "functions" -Recurse -Filter "*.js" | ForEach-Object { $_.FullName })
if (Test-Path "app\app.js") { $jsFiles += "app\app.js" }
if (Test-Path "app\modules") { $jsFiles += (Get-ChildItem -Path "app\modules" -Filter "*.js" | ForEach-Object { $_.FullName }) }
if (Test-Path "cli") { $jsFiles += (Get-ChildItem -Path "cli" -Filter "*.mjs" | ForEach-Object { $_.FullName }) }
foreach ($f in $jsFiles) {
    node --check $f
    if ($LASTEXITCODE -ne 0) { throw "JS syntax error in $f" }
}
Write-Host "  OK ($($jsFiles.Count) JS files)" -ForegroundColor Green

Write-Host "[2/7] Python syntax checks..." -ForegroundColor DarkGray
python -m py_compile _build.py _content.py _content_extra.py _config.py scripts\sync-knowledge.py scripts\compile-agents.py scripts\extract-office-md.py
if ($LASTEXITCODE -ne 0) { throw "Python compile check failed" }
Write-Host "  OK (7 Python modules)" -ForegroundColor Green

Write-Host "[3/7] Secret scan & deploy exclusion gate..." -ForegroundColor DarkGray
python tests\security\secret-scan.py
if ($LASTEXITCODE -ne 0) { throw "Secret scan failed" }

Write-Host "[4/7] Skill, playbook & plugin linters..." -ForegroundColor DarkGray
python tests\security\skill-lint.py
if ($LASTEXITCODE -ne 0) { throw "Skill lint failed" }
python tests\security\plugin-lint.py
if ($LASTEXITCODE -ne 0) { throw "Plugin lint failed" }

Write-Host "[5/7] Static HTML / JSON-LD / redirect / email integrity..." -ForegroundColor DarkGray
python tests\security\static-integrity.py
if ($LASTEXITCODE -ne 0) { throw "Static integrity failed" }

Write-Host "[6/7] API TDD contract tests (public + SaaS + multi-agent)..." -ForegroundColor DarkGray
node tests\api\public-api.test.mjs
if ($LASTEXITCODE -ne 0) { throw "Public API tests failed" }
node tests\api\saas-api.test.mjs
if ($LASTEXITCODE -ne 0) { throw "SaaS API tests failed" }
node tests\api\agents-orchestration.test.mjs
if ($LASTEXITCODE -ne 0) { throw "Multi-agent orchestration tests failed" }
node tests\api\subscriptions-services.test.mjs
if ($LASTEXITCODE -ne 0) { throw "Subscriptions & Active Services API tests failed" }
node tests\api\integrations-cli.test.mjs
if ($LASTEXITCODE -ne 0) { throw "Integrations, Antigravity CLI, Webhooks & Runner API tests failed" }
node tests\api\enterprise-v3.test.mjs
if ($LASTEXITCODE -ne 0) { throw "Enterprise v3 (D1, JWT, CORS, Rate Limit, Stripe Webhook, SSRF) tests failed" }

Write-Host "[7/7] Agent manifest freshness check..." -ForegroundColor DarkGray
python scripts\compile-agents.py
if ($LASTEXITCODE -ne 0) { throw "Agent manifest compilation failed" }

if ($IncludePlaywright) {
    Write-Host "[E2E] Playwright desktop + mobile + SaaS audit..." -ForegroundColor DarkGray
    node tests\e2e\playwright-audit.mjs
    if ($LASTEXITCODE -ne 0) { throw "Playwright E2E audit failed" }
}

Write-Host "`nALL VERIFICATION GATES PASSED." -ForegroundColor Green
