param(
  [ValidateSet("start", "stop", "status")]
  [string]$Action = "start"
)

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$botDir = Join-Path $root "bot-engine"
$dashDir = Join-Path $root "admin-dashboard"
$pm2 = Join-Path $botDir "node_modules\.bin\pm2.cmd"

function Test-Port {
  param([int]$Port)
  return [bool](Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
}

function Get-PortPids {
  param([int]$Port)
  $connections = @(Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
  return @($connections | ForEach-Object { $_.OwningProcess } | Where-Object { $_ -gt 0 } | Select-Object -Unique)
}

function Stop-Port {
  param([int]$Port)
  foreach ($pidValue in Get-PortPids -Port $Port) {
    $proc = Get-Process -Id $pidValue -ErrorAction SilentlyContinue
    if ($proc) {
      Stop-Process -Id $pidValue -Force -ErrorAction SilentlyContinue
    }
  }
}

function Start-Engine {
  if (Test-Port -Port 4000) {
    Write-Host "Engine API already running on http://127.0.0.1:4000"
    return
  }

  if (Test-Path -LiteralPath $pm2) {
    $appsJson = & $pm2 jlist 2>$null
    try {
      $apps = @($appsJson | ConvertFrom-Json)
    } catch {
      $apps = @()
    }
    $engine = @($apps | Where-Object { $_.name -eq "kigali-quant-engine" })
    Push-Location -LiteralPath $botDir
    try {
      if ($engine.Count -gt 0) {
        & $pm2 restart kigali-quant-engine --update-env | Out-Host
      } else {
        & $pm2 start ecosystem.config.cjs | Out-Host
      }
    } finally {
      Pop-Location
    }
  } else {
    Start-Process -FilePath "npm.cmd" -ArgumentList @("run", "dev") -WorkingDirectory $botDir -WindowStyle Normal | Out-Null
  }
}

function Stop-Engine {
  if (Test-Path -LiteralPath $pm2) {
    & $pm2 stop kigali-quant-engine 2>$null | Out-Host
  }
  Stop-Port -Port 4000
}

function Start-Dashboard {
  if (Test-Port -Port 5173) {
    Write-Host "Dashboard already running on http://127.0.0.1:5173"
  } else {
    Write-Host "Starting dashboard on http://127.0.0.1:5173"
    Start-Process -FilePath "npm.cmd" -ArgumentList @("run", "dev", "--", "--host", "127.0.0.1", "--port", "5173") -WorkingDirectory $dashDir -WindowStyle Normal | Out-Null
  }
}

function Stop-Dashboard {
  Stop-Port -Port 5173
}

function Show-Status {
  $engine = if (Test-Port -Port 4000) { "RUNNING" } else { "STOPPED" }
  $dashboard = if (Test-Port -Port 5173) { "RUNNING" } else { "STOPPED" }
  Write-Host "Engine API  : $engine (http://127.0.0.1:4000)"
  Write-Host "Dashboard   : $dashboard (http://127.0.0.1:5173)"
}

switch ($Action) {
  "start" {
    Start-Engine
    Start-Dashboard
    Start-Sleep -Seconds 4
    Show-Status
    if (Test-Port -Port 5173) {
      Start-Process "http://127.0.0.1:5173/" | Out-Null
    }
  }
  "stop" {
    Stop-Dashboard
    Stop-Engine
    Start-Sleep -Seconds 1
    Show-Status
  }
  "status" {
    Show-Status
  }
}
