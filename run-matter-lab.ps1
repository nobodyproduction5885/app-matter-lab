$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw 'Node.js 20 or newer is required.'
}
Start-Job -ScriptBlock {
  Start-Sleep -Seconds 1
  Start-Process 'http://127.0.0.1:3180'
} | Out-Null
Write-Host 'Starting Matter Lab at http://127.0.0.1:3180'
Write-Host 'Press Ctrl+C to stop.'
node tools/serve.mjs dist
