# Rebuilds the baked basement scene from the models in assets/modelos.
#   powershell -File scripts/escenario/hornear.ps1            build, check overlaps, bake, export
#   powershell -File scripts/escenario/hornear.ps1 -Vistas    also render a preview from every camera pose
# Output: assets/escenario/sotano-inicio.glb, assets/escenario/sotano-cuarto.glb and
#         app/src/basement/escenario.json (camera poses, label anchors, Don Tempo's places).
param([switch]$Vistas)
$ErrorActionPreference = "Stop"
$root = Resolve-Path "$PSScriptRoot\..\.."
$blender = if ($env:BLENDER) { $env:BLENDER } else { "C:\Program Files\Blender Foundation\Blender 5.2\blender.exe" }
$gltfpack = if ($env:GLTFPACK) { $env:GLTFPACK } else { Join-Path $env:USERPROFILE "herramientas\gltfpack\gltfpack.exe" }
$tmp = Join-Path $env:TEMP "tonetaste-escenario"
New-Item -ItemType Directory -Force $tmp, "$root\assets\escenario" | Out-Null

$modes = @("revisar", "hornear"); if ($Vistas) { $modes += "vistas" }
# Blender writes warnings to stderr; they must not stop the script.
$ErrorActionPreference = "Continue"
$log = & $blender -b --factory-startup --python "$PSScriptRoot\construir.py" -- "$root\assets\modelos" $tmp @modes 2>$null
$ErrorActionPreference = "Stop"
$log | Select-String "SOLAPE|FUERA|ESCALON|DON TEMPO|Sin solapes|HORNEANDO|LUZ|EXPORTADO|ESCENARIO|Traceback|Error"
if ($log | Select-String -CaseSensitive "^(SOLAPE |FUERA DEL CUARTO|ESCALON \d+:|DON TEMPO |CAMARA )") { throw "The scene has overlaps or the camera brushes something: fix construir.py before baking." }
if (-not (Test-Path "$tmp\escenario.json")) { throw "The bake did not finish." }

# Meshopt compression. Light is stored in 10-bit vertex colours; named nodes survive in the first file
# because the app looks the stations up by name.
& $gltfpack -i "$tmp\sotano-inicio-0.glb" -o "$root\assets\escenario\sotano-inicio.glb" -cc -kn -vc 10 -vt 14 -vp 15
& $gltfpack -i "$tmp\sotano-cuarto-0.glb" -o "$root\assets\escenario\sotano-cuarto.glb" -cc -vc 10 -vt 14 -vp 15
Copy-Item "$tmp\escenario.json" "$root\app\src\basement\escenario.json" -Force
Get-ChildItem "$root\assets\escenario" | ForEach-Object { "{0}  {1:N1} MB" -f $_.Name, ($_.Length / 1MB) }
