Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot

Write-Host "Stopping Docker services..." -ForegroundColor Cyan
$dockerAvailable = [bool](Get-Command "docker" -ErrorAction SilentlyContinue)
if ($dockerAvailable) {
  Push-Location $repoRoot
  try {
    docker compose down
  }
  finally {
    Pop-Location
  }
}
else {
  Write-Host "Docker not installed, skipping Docker shutdown."
}

Write-Host "Stopping local PowerShell windows with tianya-skill in title..." -ForegroundColor Cyan
Get-Process -Name powershell -ErrorAction SilentlyContinue | Where-Object {
  $_.MainWindowTitle -like "*tianya-skill*"
} | Stop-Process -Force

Write-Host "Stopped." -ForegroundColor Green
