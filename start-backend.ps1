# Starts PHP backend on :8000 and tunnels it via ngrok reserved domain.
# Usage (preferred): start-backend.bat   OR   double-click start-backend.bat
# Usage (PowerShell): powershell -NoProfile -ExecutionPolicy Bypass -File .\start-backend.ps1
# Note: plain ".\start-backend.ps1" may open Notepad if .ps1 is associated with an editor.
param(
    [int]$Port = 8000,
    [string]$Domain = "countdown-rocket-hatred.ngrok-free.dev",
    [string]$DocRoot = "backend"
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

Write-Host "Starting PHP server on 0.0.0.0:$Port (docroot: $DocRoot)..."
$phpArgs = @("-S", "0.0.0.0:$Port", "-t", $DocRoot)
Start-Process -FilePath "php" -ArgumentList $phpArgs -WorkingDirectory $root -WindowStyle Minimized

Write-Host "Starting ngrok tunnel -> https://$Domain (local :$Port)..."
# ngrok free-tier reserved domain; auth token comes from ngrok config.
# --url is the current flag (older agents used --domain, now deprecated).
ngrok http --url=https://$Domain $Port
