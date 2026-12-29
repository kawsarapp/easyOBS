# easyOBS v1.0.0 — Windows 10/11 Portable ZIP & Inno Setup .exe Builder (by Kawsar)
# Usage: powershell -ExecutionPolicy Bypass -File scripts\package-windows.ps1

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$Version = "2.0.0"
$OutDir = Join-Path $RootDir "dist-packages"
$StageDir = Join-Path $OutDir "easyOBS-win64-$Version"

Write-Host "[easyOBS Windows Packager] Preparing staging directory..."
if (Test-Path $StageDir) { Remove-Item -Recurse -Force $StageDir }
New-Item -ItemType Directory -Force -Path $OutDir, $StageDir | Out-Null

Copy-Item (Join-Path $RootDir "package.json") $StageDir
Copy-Item -Recurse (Join-Path $RootDir "assets") (Join-Path $StageDir "assets")
New-Item -ItemType Directory -Force -Path (Join-Path $StageDir "scripts") | Out-Null
Copy-Item (Join-Path $RootDir "scripts\setup-windows.ps1") (Join-Path $StageDir "scripts\setup-windows.ps1")
Copy-Item (Join-Path $RootDir "Setup-Windows.bat") (Join-Path $StageDir "Setup-Windows.bat")

foreach ($pkg in @("shared", "obs-bridge", "media-worker")) {
    $dest = Join-Path $StageDir "packages\$pkg"
    New-Item -ItemType Directory -Force -Path $dest | Out-Null
    Copy-Item (Join-Path $RootDir "packages\$pkg\package.json") $dest
    Copy-Item -Recurse (Join-Path $RootDir "packages\$pkg\dist") (Join-Path $dest "dist")
}

foreach ($app in @("server", "overlay", "studio-ui")) {
    $dest = Join-Path $StageDir "apps\$app"
    New-Item -ItemType Directory -Force -Path $dest | Out-Null
    Copy-Item (Join-Path $RootDir "apps\$app\package.json") $dest
    Copy-Item -Recurse (Join-Path $RootDir "apps\$app\dist") (Join-Path $dest "dist")
}

Copy-Item -Recurse (Join-Path $RootDir "node_modules") (Join-Path $StageDir "node_modules")

# Create 1-Click Windows Watchdog Launcher (.bat)
$LauncherBat = @"
@echo off
title easyOBS v$Version — Broadcast Studio Watchdog (by Kawsar)
cd /d "%~dp0"
set EASYOBS_PORT=4780
start "" http://127.0.0.1:4780/
node apps\server\dist\watchdog.js
"@
Set-Content -Path (Join-Path $StageDir "Start-easyOBS.bat") -Value $LauncherBat -Encoding ASCII

# Build Portable Windows ZIP
$ZipPath = Join-Path $OutDir "easyOBS-$Version-win64-portable.zip"
if (Test-Path $ZipPath) { Remove-Item -Force $ZipPath }
Compress-Archive -Path "$StageDir\*" -DestinationPath $ZipPath
Write-Host "[easyOBS Windows Packager] Built portable ZIP: $ZipPath"

# Build Windows .exe Installer if Inno Setup (ISCC.exe) is available
$Iscc = Get-Command "ISCC.exe" -ErrorAction SilentlyContinue
if ($Iscc) {
    $IssPath = Join-Path $RootDir "installer\windows\easyobs.iss"
    & $Iscc.Source "/DMyAppVersion=$Version" "/DStageDir=$StageDir" "/DOutDir=$OutDir" $IssPath
    Write-Host "[easyOBS Windows Packager] Built Windows .exe setup installer!"
} else {
    Write-Host "[easyOBS Windows Packager] Inno Setup (ISCC.exe) not installed — portable ZIP created cleanly."
}
