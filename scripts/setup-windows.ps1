# easyOBS v2.0.0 — Windows 10/11 1-Click Auto-Dependency Setup & Launcher (by Kawsar)
# Automatically detects and installs missing Git, Node.js LTS, FFmpeg, OBS Studio & cloudflared via winget,
# configures Windows Firewall (port 4780), builds the workspace, and launches easyOBS Watchdog.
param(
    [switch]$DepsOnly,
    [switch]$SkipObs
)

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)

function Refresh-SessionPath {
    $machine = [System.Environment]::GetEnvironmentVariable("Path", "Machine")
    $user = [System.Environment]::GetEnvironmentVariable("Path", "User")
    $env:Path = "$machine;$user"
}

function Ensure-WingetPackage {
    param(
        [string]$CheckCmd,
        [string]$WingetId,
        [string]$Label,
        [string]$FallbackPath = ""
    )
    Refresh-SessionPath
    $found = Get-Command $CheckCmd -ErrorAction SilentlyContinue
    if (-not $found -and $FallbackPath -and (Test-Path $FallbackPath)) {
        $found = $true
    }
    if ($found) {
        Write-Host "  [OK] $Label is already installed." -ForegroundColor Green
        return
    }
    Write-Host "  [INSTALLING] $Label ($WingetId)..." -ForegroundColor Yellow
    $winget = Get-Command "winget" -ErrorAction SilentlyContinue
    if (-not $winget) {
        Write-Host "  [WARN] winget not found. Please install $Label manually." -ForegroundColor Red
        return
    }
    & winget install --id $WingetId -e --accept-package-agreements --accept-source-agreements
    Refresh-SessionPath
}

Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host "  easyOBS v2.0.0 — Windows Auto-Setup (by Kawsar)" -ForegroundColor Cyan
Write-Host "=====================================================" -ForegroundColor Cyan

Ensure-WingetPackage -CheckCmd "git" -WingetId "Git.Git" -Label "Git"
Ensure-WingetPackage -CheckCmd "node" -WingetId "OpenJS.NodeJS.LTS" -Label "Node.js LTS"
Ensure-WingetPackage -CheckCmd "ffmpeg" -WingetId "Gyan.FFmpeg" -Label "FFmpeg"
if (-not $SkipObs) {
    Ensure-WingetPackage -CheckCmd "obs64" -WingetId "OBSProject.OBSStudio" -Label "OBS Studio" -FallbackPath "C:\Program Files\obs-studio\bin\64bit\obs64.exe"
}
Ensure-WingetPackage -CheckCmd "cloudflared" -WingetId "Cloudflare.cloudflared" -Label "Cloudflare Tunnel (cloudflared)" -FallbackPath "C:\Program Files\cloudflared\cloudflared.exe"

# Open Windows Firewall TCP 4780 on Private Wi-Fi if running as Administrator
$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if ($isAdmin) {
    if (-not (Get-NetFirewallRule -DisplayName "easyOBS Studio (TCP 4780)" -ErrorAction SilentlyContinue)) {
        New-NetFirewallRule -DisplayName "easyOBS Studio (TCP 4780)" -Direction Inbound -Protocol TCP -LocalPort 4780 -Profile Private -Action Allow | Out-Null
        Write-Host "  [OK] Windows Firewall rule added for LAN Wi-Fi QR access (port 4780)." -ForegroundColor Green
    }
}

if ($DepsOnly) {
    Write-Host "[easyOBS] Dependency check complete!" -ForegroundColor Green
    exit 0
}

Set-Location $RootDir
Refresh-SessionPath
Write-Host ""
Write-Host "[easyOBS] Installing workspace packages and building..." -ForegroundColor Cyan
& npm install
& npm run build

Write-Host ""
Write-Host "[easyOBS] Launching Studio Control at http://127.0.0.1:4780/ ..." -ForegroundColor Green
Start-Process "http://127.0.0.1:4780/"
& npm run start:watchdog
