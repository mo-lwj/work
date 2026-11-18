param([string]$ToolsRoot = "", [switch]$SyncOnly)
$ErrorActionPreference = "Stop"
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
if (!$ToolsRoot) { $ToolsRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..\..\tools')) }
$env:JAVA_HOME = Join-Path $ToolsRoot "jdk-21"
$env:ANDROID_HOME = Join-Path $ToolsRoot "android-sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:GRADLE_USER_HOME = Join-Path $ToolsRoot "gradle-home"
$env:Path = "$(Join-Path $ToolsRoot 'node');$(Join-Path $env:JAVA_HOME 'bin');$env:Path"
$node = Join-Path $ToolsRoot "node\node.exe"
if (!(Test-Path -LiteralPath $node)) { throw "Node 22 missing; use -ToolsRoot to specify the tools folder." }
if (!(Test-Path -LiteralPath (Join-Path $env:JAVA_HOME 'bin\javac.exe'))) { throw "JDK 21 missing." }
Push-Location $projectRoot
try {
  & $node scripts/build.mjs
  if ($LASTEXITCODE -ne 0) { throw "Web build failed." }
  if (!(Test-Path -LiteralPath (Join-Path $projectRoot 'android'))) {
    & $node node_modules/@capacitor/cli/bin/capacitor add android
    if ($LASTEXITCODE -ne 0) { throw "Android scaffold failed." }
  }
  & $node node_modules/@capacitor/cli/bin/capacitor sync android
  if ($LASTEXITCODE -ne 0) { throw "Android sync failed." }
  if ($SyncOnly) { return }
  Push-Location (Join-Path $projectRoot 'android')
  try { & .\gradlew.bat --no-daemon assembleDebug; if ($LASTEXITCODE -ne 0) { throw "APK build failed." } }
  finally { Pop-Location }
  New-Item -ItemType Directory -Force -Path (Join-Path $projectRoot 'dist') | Out-Null
  Copy-Item -LiteralPath (Join-Path $projectRoot 'android\app\build\outputs\apk\debug\app-debug.apk') -Destination (Join-Path $projectRoot 'dist\keheng-debug.apk') -Force
  Write-Output "APK: $projectRoot\dist\keheng-debug.apk"
} finally { Pop-Location }
