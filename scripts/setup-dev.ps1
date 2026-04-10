param(
  [switch]$ForceInstall
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot

function Write-Step($message) {
  Write-Host ""
  Write-Host "==> $message" -ForegroundColor Cyan
}

function Ensure-Command($name) {
  if (-not (Get-Command $name -ErrorAction SilentlyContinue)) {
    throw "Missing required command: $name"
  }
}

function Invoke-Step($title, [scriptblock]$script) {
  Write-Step $title
  & $script
  if ($LASTEXITCODE -ne $null -and $LASTEXITCODE -ne 0) {
    throw "$title failed with exit code $LASTEXITCODE"
  }
}

Ensure-Command "pnpm"
Ensure-Command "node"
$dockerAvailable = [bool](Get-Command "docker" -ErrorAction SilentlyContinue)
Write-Step "Required tools detected"
if ($dockerAvailable) {
  Write-Host "Docker detected. It is optional in the current SQLite mode."
}
else {
  Write-Host "Docker not detected. Continuing with local SQLite mode."
}

Write-Step "Ensuring .env exists"
$envFile = Join-Path $repoRoot ".env"
$envExampleFile = Join-Path $repoRoot ".env.example"
$runtimeDatabaseUrl = 'DATABASE_URL="file:./prisma/dev.db"'
$prismaDatabaseUrl = 'DATABASE_URL="file:./dev.db"'
if (-not (Test-Path $envFile)) {
  Copy-Item $envExampleFile $envFile
  Write-Host "Created .env from .env.example"
}

$envContent = Get-Content $envFile -Raw
if ($envContent -notmatch 'DATABASE_URL=') {
  Add-Content -Path $envFile -Value "`n$runtimeDatabaseUrl"
  Write-Host "Added default SQLite DATABASE_URL to .env"
}
elseif ($envContent -match 'DATABASE_URL=.*postgresql://' -or $envContent -match 'DATABASE_URL=.*file:\./dev\.db') {
  $updatedEnvContent = $envContent -replace 'DATABASE_URL=.*', $runtimeDatabaseUrl
  Set-Content -Path $envFile -Value $updatedEnvContent
  Write-Host "Normalized runtime DATABASE_URL in .env"
}

$prismaEnvFile = Join-Path $repoRoot "prisma\.env"
Set-Content -Path $prismaEnvFile -Value $prismaDatabaseUrl
Write-Host "Synced DATABASE_URL to prisma/.env"

if ($dockerAvailable) {
  Invoke-Step "Starting optional Docker services" {
    Push-Location $repoRoot
    try {
      docker compose up -d
    }
    finally {
      Pop-Location
    }
  }
}
else {
  Write-Step "Skipping Docker startup"
}

$pnpmStoreDir = Join-Path $repoRoot "node_modules"
if ($ForceInstall -or -not (Test-Path $pnpmStoreDir)) {
  Invoke-Step "Installing dependencies" {
    Push-Location $repoRoot
    try {
      pnpm install
    }
    finally {
      Pop-Location
    }
  }
}
else {
  Write-Step "Dependencies already present, skipping pnpm install"
}

Invoke-Step "Generating Prisma client" {
  Push-Location $repoRoot
  try {
    pnpm db:generate
  }
  finally {
    Pop-Location
  }
}

Invoke-Step "Pushing Prisma schema" {
  Push-Location $repoRoot
  try {
    pnpm db:push
  }
  finally {
    Pop-Location
  }
}

Invoke-Step "Seeding database" {
  Push-Location $repoRoot
  try {
    pnpm db:seed
  }
  finally {
    Pop-Location
  }
}

Write-Host ""
Write-Host "Setup completed." -ForegroundColor Green
