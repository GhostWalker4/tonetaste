# Downloads CC0 models from Poly Haven (1k textures) and packs each into assets/modelos/ph/<name>.glb.
#   powershell -File scripts/modelos/descargar-ph.ps1 lightbulb_01 throw_pillows_01
param([Parameter(ValueFromRemainingArguments = $true)][string[]]$Names)
$ErrorActionPreference = "Stop"
$root = Resolve-Path "$PSScriptRoot\..\.."
$gltfpack = if ($env:GLTFPACK) { $env:GLTFPACK } else { Join-Path $env:USERPROFILE "herramientas\gltfpack\gltfpack.exe" }
$tmp = Join-Path $env:TEMP "tonetaste-ph"

foreach ($name in $Names) {
  $dir = Join-Path $tmp $name
  New-Item -ItemType Directory -Force $dir | Out-Null
  $files = (Invoke-RestMethod "https://api.polyhaven.com/files/$name").gltf.'1k'.gltf
  $gltf = Join-Path $dir "$name.gltf"
  Invoke-WebRequest $files.url -OutFile $gltf -UseBasicParsing
  foreach ($entry in $files.include.PSObject.Properties) {
    $target = Join-Path $dir $entry.Name
    New-Item -ItemType Directory -Force (Split-Path $target) | Out-Null
    Invoke-WebRequest $entry.Value.url -OutFile $target -UseBasicParsing
  }
  $out = "$root\assets\modelos\ph\$name.glb"
  & $gltfpack -i $gltf -o $out -cc -kn -tw
  "{0}  {1:N0} KB" -f $name, ((Get-Item $out).Length / 1KB)
}
