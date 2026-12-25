#Requires -Version 5.1
<#
.SYNOPSIS
  One-shot production setup: forms, analytics, build, Cloudflare Pages deploy.

.EXAMPLE
  .\scripts\setup-production.ps1
  .\scripts\setup-production.ps1 -GaMeasurementId "G-XXXXXXXXXX"
#>
param(
    [string]$GaMeasurementId = "",
    [string]$FormEndpoint = "https://formsubmit.co/hello@tsbrenterprises.com",
    [string]$PagesProject = "tsbr-enterprises",
    [switch]$SkipDeploy,
    [switch]$SkipTests
)

$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent
Set-Location $Root

function Write-EnvValue {
    param([string]$Key, [string]$Value)
    $envPath = Join-Path $Root ".env"
    $lines = @()
    if (Test-Path $envPath) { $lines = Get-Content $envPath -Encoding UTF8 }
    $found = $false
    $out = foreach ($line in $lines) {
        if ($line -match "^\s*$([regex]::Escape($Key))\s*=") {
            $found = $true
            "$Key=$Value"
        } else { $line }
    }
    if (-not $found) { $out += "$Key=$Value" }
    $out | Set-Content $envPath -Encoding UTF8
    Write-Host "  .env -> $Key" -ForegroundColor DarkGray
}

Write-Host "`n=== TSBR Production Setup ===" -ForegroundColor Cyan

# Load existing .env
$envFile = Join-Path $Root ".env"
if (Test-Path $envFile) {
    Get-Content $envFile | ForEach-Object {
        if ($_ -match '^\s*([^#=]+?)\s*=\s*(.+)$') {
            $k = $Matches[1].Trim(); $v = $Matches[2].Trim().Trim('"').Trim("'")
            if ($k -and $k -notin @('PATH','HOME')) { Set-Item -Path "env:$k" -Value $v }
        }
    }
}

if (-not $GaMeasurementId -and $env:TSBR_GA_MEASUREMENT_ID) {
    $GaMeasurementId = $env:TSBR_GA_MEASUREMENT_ID
}

if (-not $GaMeasurementId) {
    Write-Host "`nGA4: No measurement ID found." -ForegroundColor Yellow
    Write-Host "  1. Open https://analytics.google.com/"
    Write-Host "  2. Admin -> Create property 'TSBR Enterprises' for tsbrenterprises.com"
    Write-Host "  3. Data stream -> Web -> copy Measurement ID (G-XXXXXXXXXX)"
    Write-Host "  4. Re-run: .\scripts\setup-production.ps1 -GaMeasurementId 'G-XXXXXXXXXX'"
} else {
    Write-EnvValue -Key "TSBR_GA_MEASUREMENT_ID" -Value $GaMeasurementId
    Write-Host "GA4 configured: $GaMeasurementId" -ForegroundColor Green
}

Write-EnvValue -Key "TSBR_FORMSPREE_ENDPOINT" -Value $FormEndpoint
Write-Host "Contact forms -> $FormEndpoint" -ForegroundColor Green

Write-Host "`nBuilding site..."
python _build.py
if ($LASTEXITCODE -ne 0) { throw "Build failed" }

if (-not $SkipTests) {
    Write-Host "`nRunning Superpowers pre-deploy verification gate..."
    & (Join-Path $PSScriptRoot "run-all-tests.ps1")
    if ($LASTEXITCODE -ne 0) { throw "Pre-deploy verification gate failed" }
}

if ($SkipDeploy) {
    Write-Host "Skipping deploy (-SkipDeploy)." -ForegroundColor Yellow
    exit 0
}

if (-not $env:CLOUDFLARE_API_TOKEN) {
    if (Test-Path $envFile) {
        Get-Content $envFile | ForEach-Object {
            if ($_ -match '^\s*CLOUDFLARE_API_TOKEN\s*=\s*(.+)$') {
                $env:CLOUDFLARE_API_TOKEN = $Matches[1].Trim().Trim('"').Trim("'")
            }
            if ($_ -match '^\s*CLOUDFLARE_ACCOUNT_ID\s*=\s*(.+)$') {
                $env:CLOUDFLARE_ACCOUNT_ID = $Matches[1].Trim().Trim('"').Trim("'")
            }
        }
    }
}

if (-not $env:CLOUDFLARE_API_TOKEN) {
    Write-Host "Cloudflare credentials not in .env — run deploy manually:" -ForegroundColor Yellow
    Write-Host "  npx wrangler pages deploy . --project-name $PagesProject --branch main"
    exit 0
}

Write-Host "`nStaging public assets (excluding secrets, SOPs, and build scripts)..."
$stageDir = Join-Path $env:TEMP "tsbr-pages-dist"
if (Test-Path $stageDir) { Remove-Item $stageDir -Recurse -Force }
New-Item -ItemType Directory -Path $stageDir -Force | Out-Null

$excludeList = @("_build.py", "_content.py", "_content_extra.py", "_config.py", "formspree.json",
    ".env", ".env.example", ".gitignore", "deploy.config.example.json", "deploy.config.json",
    "scripts", "__pycache__", ".git", "_legacy", ".wrangler", "knowledge", ".agents", "GEMINI.md", "functions")
$cfgPath = Join-Path $Root "deploy.config.json"
if (Test-Path $cfgPath) {
    $cfg = Get-Content $cfgPath -Raw | ConvertFrom-Json
    if ($cfg.exclude) { $excludeList = @($cfg.exclude) + @("functions") }
}

$publicFiles = Get-ChildItem -Path $Root -Recurse -File | Where-Object {
    $rel = $_.FullName.Substring($Root.Length + 1)
    $skip = $false
    foreach ($pat in $excludeList) {
        if ($rel -eq $pat -or $rel -like "$pat\*" -or $rel -like "*\$pat") { $skip = $true; break }
    }
    -not $skip
}
foreach ($f in $publicFiles) {
    $rel = $f.FullName.Substring($Root.Length + 1)
    $destFile = Join-Path $stageDir $rel
    $destParent = Split-Path $destFile -Parent
    if (-not (Test-Path $destParent)) { New-Item -ItemType Directory -Path $destParent -Force | Out-Null }
    Copy-Item $f.FullName $destFile -Force
}
Write-Host "Staged $($publicFiles.Count) public files to $stageDir" -ForegroundColor DarkGray

Write-Host "`nDeploying to Cloudflare Pages ($PagesProject)..."
$env:WRANGLER_SEND_METRICS = "false"
$env:CI = "true"
npx --yes wrangler pages deploy $stageDir --project-name $PagesProject --branch main --commit-dirty=true
$deployExit = $LASTEXITCODE
if (Test-Path $stageDir) { Remove-Item $stageDir -Recurse -Force }
if ($deployExit -ne 0) { throw "Cloudflare deploy failed" }

Write-Host "`nProduction setup complete." -ForegroundColor Green
Write-Host "  Preview:  http://localhost:8080"
Write-Host "  Live:     https://$PagesProject.pages.dev"
Write-Host "  Domain:   Add CNAME tsbrenterprises.com to $PagesProject.pages.dev in Cloudflare DNS"
Write-Host ""