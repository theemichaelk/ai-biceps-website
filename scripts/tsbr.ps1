#Requires -Version 5.1
<#
.SYNOPSIS
  Windows wrapper for the official TSBR Growth OS CLI (cli/tsbr.mjs).
  Example: .\scripts\tsbr.ps1 health
  Example: .\scripts\tsbr.ps1 audit --biz "Lone Star HVAC" --metro "Houston" --json
#>
$Root = Split-Path $PSScriptRoot -Parent
$Cli = Join-Path $Root "cli\tsbr.mjs"
& node $Cli @args
exit $LASTEXITCODE
