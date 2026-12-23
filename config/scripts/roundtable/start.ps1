param([switch]$Rebuild, [string]$ProfileDirectory)
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..\..'))
Push-Location -LiteralPath $root
try {
  if (-not (Get-Command codex -ErrorAction SilentlyContinue)) {
    $package = Get-AppxPackage -Name OpenAI.Codex | Select-Object -First 1
    if ($package) {
      $resources = Join-Path $package.InstallLocation 'app\resources'
      if (Test-Path -LiteralPath (Join-Path $resources 'codex.exe')) {
        $env:PATH = "$resources;$env:PATH"
      }
    }
  }
  if ($Rebuild -or -not (Test-Path -LiteralPath 'out\roundtable\desktop.cjs')) {
    node config/scripts/roundtable/build.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Roundtable build failed' }
  }
  $runtime = node -p "require('electron')" | Select-Object -Last 1
  if ($LASTEXITCODE -ne 0) { throw 'Electron is unavailable' }
  $arguments = @('out\roundtable\desktop.cjs')
  if ($ProfileDirectory) {
    $arguments += "--user-data-dir=$([IO.Path]::GetFullPath($ProfileDirectory))"
  }
  & $runtime @arguments
  if ($LASTEXITCODE -ne 0) { throw 'Roundtable failed to start' }
} finally {
  Pop-Location
}
