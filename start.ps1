param([int]$Port = 4173)
$ErrorActionPreference = 'Stop'
$projectRoot = $PSScriptRoot
$localNode = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..\tools\node\node.exe'))
$node = if (Test-Path -LiteralPath $localNode) { $localNode } else { 'node' }
Push-Location $projectRoot
try {
  & $node scripts/build.mjs
  if ($LASTEXITCODE -ne 0) { throw 'Run npm ci first.' }
  Write-Host "Open http://127.0.0.1:$Port ; press Ctrl+C to stop."
  $env:PORT = [string]$Port
  & $node scripts/server.mjs
} finally { Pop-Location }
