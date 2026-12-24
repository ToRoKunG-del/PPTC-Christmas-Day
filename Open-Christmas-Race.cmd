@echo off
setlocal
title PPTC Christmas Day - Open Race
set "PPTC_CHECK_ONLY=0"
if /i "%~1"=="--check-only" set "PPTC_CHECK_ONLY=1"
powershell.exe -NoLogo -NoProfile -Command ^
  "$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue';" ^
  "$landing='https://torokung-del.github.io/PPTC-Christmas-Day/?view=display';" ^
  "try { $page=Invoke-WebRequest -UseBasicParsing -Uri $landing -TimeoutSec 8;" ^
  "  if ($page.StatusCode -ne 200 -or -not $page.Content.Contains('./gate.js')) { throw 'Missing launch page' };" ^
  "  if ($env:PPTC_CHECK_ONLY -ne '1') { Start-Process $landing; exit 0 }; Write-Host 'Launch page ready.' -ForegroundColor Green" ^
  "} catch { if ($env:PPTC_CHECK_ONLY -eq '1') { Write-Host 'Launch page unavailable.'; exit 1 }; Write-Host 'Using direct startup checks...' };" ^
  "$base='https://pptc-christmas-day.onrender.com'; $timer=[Diagnostics.Stopwatch]::StartNew();" ^
  "Write-Host 'PPTC Christmas Day - Waiting for Render and game storage (up to about 2 minutes)...';" ^
  "$last='No response'; while ($timer.Elapsed.TotalSeconds -lt 120) {" ^
  "  try { $health=Invoke-RestMethod -Uri ($base+'/healthz') -TimeoutSec 10 -Headers @{'Cache-Control'='no-cache'};" ^
  "    if ($health.ok -eq $true -and $health.storage -eq 'ready') {" ^
  "      $field=Invoke-WebRequest -UseBasicParsing -Uri ($base+'/display') -TimeoutSec 8;" ^
  "      if ($field.StatusCode -eq 200 -and $field.Content.Contains('app.js')) { Write-Host 'Game ready.' -ForegroundColor Green; if ($env:PPTC_CHECK_ONLY -ne '1') { Start-Process ($base+'/display') }; exit 0 };" ^
  "      $last='Waiting for the game page' } else { $last='Waiting for storage or Render startup' }" ^
  "  } catch { $last=$_.Exception.Message };" ^
  "  Write-Host ('Waiting... '+[int]$timer.Elapsed.TotalSeconds+' s'); Start-Sleep -Seconds 5 };" ^
  "Write-Host ('Game is not ready. '+$last) -ForegroundColor Yellow; exit 1"
if errorlevel 1 (
  echo Check the connection and Render status, then try again.
  if "%PPTC_CHECK_ONLY%"=="0" pause
  exit /b 1
)
endlocal
