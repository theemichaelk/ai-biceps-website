#Requires -Version 5.1
<#
.SYNOPSIS
  TSBR Growth OS — Local Document Intelligence, Office Converter & Batch OCR Folder Worker.
  Scans a local file or folder (.pdf, .docx, .xlsx, .pptx, .png, .jpg, .jpeg, .webp, .txt, .md, .csv)
  and parses each document into reading-order Markdown, cell-level tables (+ CSV), verified Texas B2B NAP,
  and optional Client NAP Drift Audit synced directly into TSBR Growth OS (`agency-docs-intel` or `tenant-<slug>`).
#>
param(
    [Parameter(Mandatory = $false)]
    [string]$InputPath = "",
    [ValidateSet("parse", "doc-parse", "ocr", "ocr-text", "nap", "nap-extract", "table", "table-extract")]
    [string]$Mode = "doc-parse",
    [string]$Client = "",
    [string]$Metro = "Houston",
    [string]$ExpectPhone = "",
    [string]$ExpectAddress = "",
    [switch]$Sample
)

$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent
Set-Location $Root

$modeShort = switch ($Mode) {
    "doc-parse" { "parse" }
    "ocr-text" { "ocr" }
    "nap-extract" { "nap" }
    "table-extract" { "table" }
    default { $Mode }
}

Write-Host "`n==================================================================" -ForegroundColor Cyan
Write-Host "  TSBR Growth OS — Document Intelligence & Batch OCR Worker v2" -ForegroundColor Cyan
Write-Host "==================================================================" -ForegroundColor Cyan

if ($Sample -or -not $InputPath) {
    Write-Host "Running sample Texas B2B capability statement parse (mode=$modeShort)..." -ForegroundColor Yellow
    node cli/tsbr.mjs doc $modeShort --sample --metro $Metro --json
    exit $LASTEXITCODE
}

$resolved = Resolve-Path $InputPath -ErrorAction Stop
$targets = @()
if (Test-Path $resolved -PathType Container) {
    $targets = Get-ChildItem $resolved -File | Where-Object { $_.Extension -match '^\.(pdf|docx|xlsx|pptx|png|jpg|jpeg|webp|txt|md|csv|html)$' }
} else {
    $targets = @(Get-Item $resolved)
}

if ($targets.Count -eq 0) {
    Write-Host "No supported files (.pdf, .docx, .xlsx, .pptx, .png, .jpg, .webp, .txt, .md, .csv) found in $resolved" -ForegroundColor Yellow
    exit 0
}

Write-Host "Found $($targets.Count) document(s) to process (mode=$modeShort, metro=$Metro)..." -ForegroundColor Green
foreach ($f in $targets) {
    Write-Host "  -> Parsing $($f.Name)..." -ForegroundColor Cyan
    $cmdArgs = @("cli/tsbr.mjs", "doc", $modeShort, "--file", $f.FullName, "--metro", $Metro, "--json")
    if ($Client) { $cmdArgs += @("--client", $Client) }
    if ($ExpectPhone) { $cmdArgs += @("--expect-phone", $ExpectPhone) }
    if ($ExpectAddress) { $cmdArgs += @("--expect-addr", $ExpectAddress) }
    $out = & node @cmdArgs
    if ($LASTEXITCODE -ne 0) {
        Write-Host "     FAILED: $($f.Name)" -ForegroundColor Red
    } else {
        $parsed = $out | ConvertFrom-Json
        $drift = if ($parsed.napDiff) { " | drift=$($parsed.napDiff.status) ($($parsed.napDiff.consistencyScore)%)" } else { "" }
        Write-Host "     OK: biz=$($parsed.nap.businessName) | readiness=$($parsed.gbpReadinessScore)/100 | tables=$($parsed.structure.tablesCount)$drift | brain=$($parsed.persistedToBrain) ($($parsed.namespace))" -ForegroundColor Green
    }
}
Write-Host "`nBatch Document Intelligence sync complete." -ForegroundColor Green
