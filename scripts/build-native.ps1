param([string]$Zig='zig')
$ErrorActionPreference='Stop'
$Zig=(Get-Command $Zig).Source
$build=Join-Path $PSScriptRoot '../build'
New-Item -ItemType Directory -Force $build | Out-Null
Push-Location $build
try {
 & $Zig cc -target x86-windows-gnu -Os -shared ../native/src/decoder.c ../native/src/transport.c ../native/src/projection.c -o H3PGReceiver.dll -lwinhttp
 if ($LASTEXITCODE -ne 0) {throw 'DLL build failed'}
 & $Zig cc -target x86-windows-gnu -Os ../native/src/host.c decoder.lib -o H3PGHost.exe
 if ($LASTEXITCODE -ne 0) {throw 'Host build failed'}
} finally {Pop-Location}

