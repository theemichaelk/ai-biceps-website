#Requires -Version 5.1
<#
.SYNOPSIS
  TSBR Growth OS — Official Google Antigravity CLI (`agy`) Headless Bridge Launcher.
  Checks `agy --version`, optionally runs a live headless JSON smoke test, or starts
  the authenticated local HTTP bridge (http://127.0.0.1:8788) so local dev and Cloudflare
  Pages SaaS can prioritize Antigravity CLI (`agy`) as the primary text engine.
#>
param(
    [int]$Port = 8788,
    [switch]$CheckOnly,
    [string]$TestPrompt = ""
)

$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent
Set-Location $Root

Write-Host "`n=============================================================" -ForegroundColor Cyan
Write-Host "  TSBR Growth OS — Antigravity CLI (agy) Headless Bridge" -ForegroundColor Cyan
Write-Host "=============================================================" -ForegroundColor Cyan

node cli/tsbr-agy-cli.mjs --status

if ($TestPrompt) {
    Write-Host "`nRunning headless Antigravity CLI (agy) smoke test..." -ForegroundColor Yellow
    node cli/tsbr-agy-cli.mjs --prompt $TestPrompt
    exit $LASTEXITCODE
}

if ($CheckOnly) {
    Write-Host "`nCheck complete. To start the local HTTP bridge, run:" -ForegroundColor Green
    Write-Host "  .\scripts\tsbr-agy-bridge.ps1 -Port $Port"
    Write-Host "To expose securely to live Cloudflare Pages (/app/admin):" -ForegroundColor DarkGray
    Write-Host "  cloudflared tunnel --url http://127.0.0.1:$Port"
    exit 0
}

$env:TSBR_AGY_BRIDGE_PORT = "$Port"
Write-Host "`nStarting authenticated Antigravity CLI bridge on http://127.0.0.1:$Port (Ctrl+C to stop)..." -ForegroundColor Green
node cli/tsbr-agy-bridge.mjs
