#!/usr/bin/env bash
# Procesa un modelo de modelos3d/ hasta assets/modelos/ (ver docs/modelos-3d.md).
# Uso: procesar.sh <archivo-original.glb> <nombre> <eje x|z> <metros> <ratio> <color> <normal> <attrib> [pend]
set -e
B="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.2/blender.exe}"
GP="${GLTFPACK:-$HOME/herramientas/gltfpack/gltfpack.exe}"
D="$(cd "$(dirname "$0")/../.." && pwd)"; T="${TMPDIR:-/tmp}/tonetaste-modelos"; mkdir -p "$T"
"$B" -b --factory-startup --python "$D/scripts/modelos/1_escala_y_pendulo.py" -- "$D/modelos3d/$1" "$T/$2-1.glb" "$3" "$4" "$2" $9
"$GP" -i "$T/$2-1.glb" -o "$T/$2-2.glb" -noq -kn -si "$5" -se 0.02
"$B" -b --factory-startup --python "$D/scripts/modelos/2_hornear_normales.py" -- "$T/$2-1.glb" "$T/$2-2.glb" "$T/$2-3.glb" 2048
"$GP" -i "$T/$2-3.glb" -o "$D/assets/modelos/$2.glb" -c -kn -tw -tq 9 -tq normal 10 -tl color "$6" -tl normal "$7" -tl attrib "$8" -tj 8
