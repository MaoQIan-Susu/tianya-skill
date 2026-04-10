param(
  [switch]$IncludeExtension,
  [switch]$OpenUrls
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$logDir = Join-Path $repoRoot "logs"
New-Item -ItemType Directory -Path $logDir -Force | Out-Null
$logFile = Join-Path $logDir ("start-dev-" + (Get-Date -Format "yyyyMMdd-HHmmss") + ".log")

function Write-Step($message) {
  Write-Host ""
  Write-Host "==> $message" -ForegroundColor Cyan
}

function Start-ServiceWindow($title, $command) {
  Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-ExecutionPolicy", "Bypass",
    "-Command",
    "Set-Location '$repoRoot'; `$host.UI.RawUI.WindowTitle = '$title'; $command"
  )
}

function Wait-ForUrl($url, $timeoutSeconds = 90) {
  $deadline = (Get-Date).AddSeconds($timeoutSeconds)
  while ((Get-Date) -lt $deadline) {
    try {
      $response = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 3
      if ($response.StatusCode -ge 200 -and $response.StatusCode -lt 500) {
        return $true
      }
    }
    catch {
      Start-Sleep -Seconds 2
    }
  }

  return $false
}

Start-Transcript -Path $logFile -Force | Out-Null

try {
  Write-Step "Running setup"
  & (Join-Path $PSScriptRoot "setup-dev.ps1")

  Write-Step "Starting API and Web dev servers"
  Start-ServiceWindow "tianya-skill API" "pnpm dev:api"
  Start-ServiceWindow "tianya-skill Web" "pnpm dev:web"

  if ($IncludeExtension) {
    Write-Step "Starting extension dev server"
    Start-ServiceWindow "tianya-skill Extension" "pnpm dev:extension"
  }

  Write-Host ""
  Write-Host "Dev environment is starting." -ForegroundColor Green
  Write-Host "Web: http://localhost:3000"
  Write-Host "API: http://localhost:4001"
  Write-Host "Demo site: http://localhost:3000/demo-site"
  Write-Host "Startup log: $logFile"
  if ($IncludeExtension) {
    Write-Host "Extension dev server window was also opened."
  }
  if ($OpenUrls) {
    Write-Step "Opening local pages"
    if (Wait-ForUrl "http://localhost:3000") {
      Start-Process "http://localhost:3000/"
      Start-Process "http://localhost:3000/demo-site"
      Write-Host "Opened http://localhost:3000/ and http://localhost:3000/demo-site"
    }
    else {
      Write-Host "Web server did not respond in time, so the URLs were not opened automatically." -ForegroundColor Yellow
      Write-Host "You can open them manually after the dev server finishes starting."
    }
  }
}
catch {
  Write-Host ""
  Write-Host "Startup failed." -ForegroundColor Red
  Write-Host $_.Exception.Message -ForegroundColor Red
  Write-Host "Startup log: $logFile" -ForegroundColor Yellow
  Read-Host "Press Enter to close"
  exit 1
}
finally {
  Stop-Transcript | Out-Null
}
