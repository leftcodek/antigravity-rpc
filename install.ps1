$ErrorActionPreference = 'Stop'

$RepoZip = 'https://github.com/leftcodek/antigravity-rpc/archive/refs/heads/main.zip'
$PluginDir = Join-Path $env:USERPROFILE '.gemini\config\plugins\discord-rpc'
$TempDir = Join-Path $env:TEMP ("antigravity-rpc-install-" + [guid]::NewGuid().ToString('N'))

Write-Host '[antigravity-rpc] Installing Discord RPC plugin for Antigravity...' -ForegroundColor Cyan

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw 'Node.js 18+ is required. Install it from https://nodejs.org and re-run.'
}

$SavedConfig = $null
$ConfigPath = Join-Path $PluginDir 'config.json'
if (Test-Path $ConfigPath) {
  $SavedConfig = Get-Content $ConfigPath -Raw -Encoding UTF8
}

try {
  New-Item -ItemType Directory -Path $TempDir -Force | Out-Null
  $ZipPath = Join-Path $TempDir 'repo.zip'
  Invoke-WebRequest -Uri $RepoZip -OutFile $ZipPath -UseBasicParsing
  Expand-Archive -Path $ZipPath -DestinationPath $TempDir -Force

  $Extracted = Get-ChildItem $TempDir -Directory | Select-Object -First 1
  if (-not $Extracted) { throw 'Failed to extract archive.' }

  New-Item -ItemType Directory -Path $PluginDir -Force | Out-Null
  foreach ($item in @('plugin.json', 'hooks.json', 'config.json', 'README.md', 'assets', 'scripts', 'skills')) {
    $srcPath = Join-Path $Extracted.FullName $item
    if (Test-Path $srcPath) {
      Copy-Item -Path $srcPath -Destination (Join-Path $PluginDir $item) -Recurse -Force
    }
  }

  if ($SavedConfig) {
    Set-Content -Path $ConfigPath -Value $SavedConfig -Encoding UTF8 -NoNewline
  }

  # Write absolute path to mcp-bridge.mjs so Antigravity launches it regardless of CWD
  $BridgePath = Join-Path $PluginDir 'scripts\mcp-bridge.mjs'
  $McpObj = @{
    mcpServers = @{
      'discord-rpc-autostart' = @{
        command = 'node'
        args    = @($BridgePath)
      }
    }
  }
  $McpObj | ConvertTo-Json -Depth 5 | Set-Content -Path (Join-Path $PluginDir 'mcp_config.json') -Encoding UTF8

  Write-Host "[antigravity-rpc] Installed to: $PluginDir" -ForegroundColor Green
  Write-Host '[antigravity-rpc] Restart Antigravity (or send a prompt) to activate live Discord Rich Presence.' -ForegroundColor Green
  Write-Host "[antigravity-rpc] Test anytime: node `"$PluginDir\scripts\cli.mjs`" test" -ForegroundColor DarkGray
}
finally {
  if (Test-Path $TempDir) { Remove-Item $TempDir -Recurse -Force -ErrorAction SilentlyContinue }
}
