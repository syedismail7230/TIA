# Automated PostgreSQL Backup Script for TIA (Windows / Local / CI)
param(
  [string]$OutDir = ".\backups"
)

if (-not (Test-Path $OutDir)) {
  New-Item -ItemType Directory -Path $OutDir | Out-Null
}

$dbUrl = $env:DIRECT_URL
if (-not $dbUrl) { $dbUrl = $env:DATABASE_URL }
if (-not $dbUrl) {
  Write-Error "DIRECT_URL or DATABASE_URL environment variable is required."
  exit 1
}

$stamp = Get-Date -Format "yyyyMMdd_HHmmss"
$outFile = Join-Path $OutDir "tia_pg_$stamp.dump"

if (-not (Get-Command pg_dump -ErrorAction SilentlyContinue)) {
  Write-Error "pg_dump CLI not found on PATH. Install PostgreSQL client tools or run GitHub Actions db-backup workflow."
  exit 1
}

pg_dump "$dbUrl" --no-owner --no-privileges --format=custom --file="$outFile"
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}

Write-Output "Backup created at $outFile"
