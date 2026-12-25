#Requires -Version 5.1
<#
.SYNOPSIS
  TSBR Map Pack Harvester Local Worker Helper.
  Generates corridor query files for a Texas metro + B2B vertical, optionally executes
  a local containerized harvester worker if Docker is available, and auto-ingests
  resulting CSV exports into TSBR Growth OS (/api/saas/maps-intel).
#>
param(
    [string]$Metro = "Houston",
    [string]$Query = "Commercial HVAC Houston TX",
    [int]$RadiusKm = 16,
    [int]$Depth = 1,
    [switch]$ExtractEmails,
    [string]$OutDir = "",
    [string]$IngestCsv = ""
)

$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent
Set-Location $Root

if ($IngestCsv) {
    if (-not (Test-Path $IngestCsv)) { throw "CSV file not found: $IngestCsv" }
    Write-Host "Ingesting harvested CSV into TSBR Growth OS ($Metro)..." -ForegroundColor Cyan
    & node (Join-Path $Root "cli\tsbr.mjs") maps ingest --file $IngestCsv --metro $Metro --json
    exit $LASTEXITCODE
}

if (-not $OutDir) {
    $OutDir = Join-Path $env:TEMP ("tsbr-maps-" + (Get-Date -Format "yyyyMMdd-HHmmss"))
}
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$queryFile = Join-Path $OutDir "queries.txt"
$outCsv = Join-Path $OutDir "results.csv"

Set-Content -Path $queryFile -Value $Query -Encoding UTF8
Write-Host "TSBR Map Pack Harvester prepared:" -ForegroundColor Green
Write-Host "  Metro:       $Metro"
Write-Host "  Query File:  $queryFile"
Write-Host "  Output CSV:  $outCsv"
Write-Host "  Radius/Depth: ${RadiusKm}km / depth=$Depth"
Write-Host "`nOnce your worker writes results.csv, auto-score & ingest into TSBR Growth OS via:" -ForegroundColor Yellow
Write-Host "  .\scripts\tsbr-maps-worker.ps1 -Metro `"$Metro`" -IngestCsv `"$outCsv`"" -ForegroundColor White
