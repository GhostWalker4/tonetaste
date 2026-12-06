# Prints the real size of every model the scene uses (Blender, headless).
# Usage: blender -b --factory-startup --python medir.py -- <models dir> <out json>
import bpy, sys, json, os
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1:]
root, out = args[0], args[1]
sizes = {}
for folder in ("", "ph"):
    base = os.path.join(root, folder)
    for name in sorted(os.listdir(base)):
        if not name.endswith(".glb"):
            continue
        bpy.ops.wm.read_factory_settings(use_empty=True)
        try:
            bpy.ops.import_scene.gltf(filepath=os.path.join(base, name))
        except Exception as error:  # noqa: BLE001
            sizes[name] = {"error": str(error)[:120]}
            continue
        lo, hi, tris = Vector((1e9,) * 3), Vector((-1e9,) * 3), 0
        for ob in bpy.context.scene.objects:
            if ob.type != "MESH":
                continue
            tris += sum(len(p.vertices) - 2 for p in ob.data.polygons)
            for corner in ob.bound_box:
                w = ob.matrix_world @ Vector(corner)
                lo = Vector(map(min, lo, w)); hi = Vector(map(max, hi, w))
        # Blender is Z-up: x = width, y = depth, z = height.
        sizes[name[:-4]] = {
            "size": [round(hi[i] - lo[i], 3) for i in range(3)],
            "min": [round(v, 3) for v in lo], "max": [round(v, 3) for v in hi],
            "tris": tris, "nodes": [o.name for o in bpy.context.scene.objects][:6],
        }
json.dump(sizes, open(out, "w"), indent=1)
print("MEDIDO", len(sizes))
