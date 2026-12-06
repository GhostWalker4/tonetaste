# Tonetaste — builds the basement scene in Blender, checks it for overlaps, renders previews,
# bakes the lighting into vertex colours and exports it for the app.
#
#   blender -b --factory-startup --python construir.py -- <models dir> <out dir> [revisar] [vistas] [hornear]
#
#   revisar  print the overlap report (always printed)
#   vistas   render a preview from every camera pose of the app into <out dir>/vistas
#   hornear  bake the lighting and export sotano-inicio.glb, sotano-cuarto.glb and escenario.json
#   datos    only rewrite escenario.json (camera poses, anchors, Don Tempo's places)
#   planta   write <out dir>/planta.json, the floor plan of every item (to find free spots)
#   fijas    render clean stills into <out dir>/fijas: the whole room and every station up close
#
# All positions below are written in the app's coordinates (three.js): x to the right, y up, z towards
# the camera. P() converts them to Blender's (z up). The layout follows the reference image
# inspiracion/referencias/sotano-escalera-referencia-calida.jpg, not the old sketch.
import bpy, bmesh, sys, os, json, math
import numpy as np
from mathutils import Vector, Matrix
from mathutils.geometry import convex_hull_2d

ARGS = sys.argv[sys.argv.index("--") + 1:]
MODELS, OUT = ARGS[0], ARGS[1]
DO_VIEWS, DO_BAKE = "vistas" in ARGS, "hornear" in ARGS
os.makedirs(os.path.join(OUT, "tex"), exist_ok=True)
rng = np.random.default_rng(11)

def P(x, y, z):
    return Vector((x, -z, y))

def to_three(v):
    return [round(v.x, 4), round(v.z, 4), round(-v.y, 4)]

# ------------------------------------------------------------------ room and stair dimensions
HX, BACK, FRONT, H = 4.3, -4.0, 5.6, 3.2
STAIR = dict(N=23, step=math.radians(30), a0=math.radians(15), rise=H / 23, R=1.45, col=0.09)
HOLE = 1.7  # half side of the ceiling opening above the stair

def step_angle(k): return STAIR["a0"] + k * STAIR["step"]
def step_top(k): return (k + 1) * STAIR["rise"]
def outward(k): return math.pi / 2 - step_angle(k)

# ------------------------------------------------------------------ procedural textures (surfaces only)
def smooth_noise(size, cells):
    small = rng.random((cells + 1, cells + 1))
    xs = np.linspace(0, cells, size, endpoint=False)
    i = xs.astype(int); f = xs - i; f = f * f * (3 - 2 * f)
    a = small[np.ix_(i, i)]; b = small[np.ix_(i, i + 1)]; c = small[np.ix_(i + 1, i)]; d = small[np.ix_(i + 1, i + 1)]
    fx = f[None, :]; fy = f[:, None]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy

def fbm(size, cells=4, octaves=5):
    total, amp, norm = np.zeros((size, size)), 1.0, 0.0
    for o in range(octaves):
        total += smooth_noise(size, cells * 2 ** o) * amp; norm += amp; amp *= 0.5
    return total / norm

def save_image(name, rgb):
    h, w, _ = rgb.shape
    img = bpy.data.images.new(name, w, h)
    rgba = np.concatenate([np.clip(rgb, 0, 1), np.ones((h, w, 1))], axis=2)[::-1]
    img.pixels.foreach_set(rgba.astype(np.float32).ravel())
    img.filepath_raw = os.path.join(OUT, "tex", name + ".png"); img.file_format = "PNG"; img.save()
    return img

def tex_brick(size=2048):
    rows, cols, mortar = 16, 8, 9
    bh, bw = size // rows, size // cols
    out = np.zeros((size, size, 3)); out[:] = (0.085, 0.062, 0.05)
    tones = np.array([(0.30, 0.15, 0.10), (0.33, 0.17, 0.11), (0.27, 0.14, 0.095), (0.35, 0.19, 0.12), (0.29, 0.16, 0.11), (0.24, 0.13, 0.10)])
    grain = fbm(size, 5, 5)
    for r in range(rows):
        for c in range(-1, cols + 1):
            x0 = c * bw + (bw // 2 if r % 2 else 0); y0 = r * bh
            xa, xb = max(0, x0 + mortar // 2), min(size, x0 + bw - mortar // 2)
            ya, yb = y0 + mortar // 2, y0 + bh - mortar // 2
            if xa >= xb: continue
            tone = tones[rng.integers(len(tones))] * (0.88 + rng.random() * 0.24) * (0.7 if rng.random() < 0.06 else 1.0)
            patch = np.ones((yb - ya, xb - xa, 1)) * tone
            shade = np.linspace(1.06, 0.9, yb - ya)[:, None, None]
            out[ya:yb, xa:xb] = patch * shade
    out *= (0.78 + grain * 0.44)[..., None]
    out += (rng.random((size, size, 1)) - 0.5) * 0.045
    return save_image("ladrillo", out)

def tex_concrete(size=1024):
    base = fbm(size, 3, 6); fine = fbm(size, 40, 3)
    v = 0.16 + base * 0.11 + fine * 0.05
    out = np.stack([v * 1.12, v * 0.98, v * 0.86], axis=2) + (rng.random((size, size, 1)) - 0.5) * 0.03
    return save_image("cemento", out)

def tex_wood(name, base, planks=8, size=1024):
    out = np.zeros((size, size, 3)); ph = size // planks
    streak = fbm(size, 3, 5)
    for p in range(planks):
        tone = 0.75 + rng.random() * 0.45
        line = rng.random((1, 96)); line = np.repeat(line, size // 96 + 1, axis=1)[:, :size]
        rows = np.arange(p * ph, (p + 1) * ph)
        grain = np.sin((np.arange(size)[None, :] * 0.035 + streak[rows] * 14 + p * 3.1)) * 0.5 + 0.5
        val = tone * (0.82 + grain * 0.22 + line * 0.06)
        out[rows] = np.array(base)[None, None, :] * val[..., None]
        out[p * ph:p * ph + 3] *= 0.35
    out += (rng.random((size, size, 1)) - 0.5) * 0.025
    return save_image(name, out)

def tex_rug(size=1024):
    h = size * 5 // 8
    yy, xx = np.mgrid[0:h, 0:size]
    out = np.zeros((h, size, 3)); out[:] = (0.36, 0.11, 0.05)
    def frame(m, t, color):
        mask = ((xx > m) & (xx < size - m) & (yy > m) & (yy < h - m)) & ~((xx > m + t) & (xx < size - m - t) & (yy > m + t) & (yy < h - m - t))
        out[mask] = color
    frame(40, 18, (0.78, 0.6, 0.34)); frame(84, 10, (0.66, 0.24, 0.07))
    for i in range(9):
        cx, cy = 160 + i * 88, h // 2
        mask = (np.abs(xx - cx) / 34 + np.abs(yy - cy) / 62) < 1
        out[mask] = (0.78, 0.6, 0.34) if i % 2 else (0.5, 0.2, 0.08)
    out *= (0.8 + fbm(size, 30, 3)[:h] * 0.4)[..., None]
    return save_image("alfombra", out)

def material(name, image=None, color=(0.8, 0.8, 0.8), rough=0.8, metal=0.0, emit=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    b.inputs["Base Color"].default_value = (*color, 1)
    if image:
        t = m.node_tree.nodes.new("ShaderNodeTexImage"); t.image = image
        m.node_tree.links.new(t.outputs["Color"], b.inputs["Base Color"])
    if emit:
        b.inputs["Emission Color"].default_value = (*emit[0], 1); b.inputs["Emission Strength"].default_value = emit[1]
    return m

# ------------------------------------------------------------------ mesh helpers (dense enough to hold baked light)
def add_object(name, verts, faces, mat, uvs=None, coll=None):
    mesh = bpy.data.meshes.new(name); mesh.from_pydata([tuple(v) for v in verts], [], faces)
    if uvs is not None:
        layer = mesh.uv_layers.new(name="UVMap")
        for poly in mesh.polygons:
            for li in poly.loop_indices: layer.data[li].uv = uvs[mesh.loops[li].vertex_index]
    mesh.materials.append(mat)
    for poly in mesh.polygons: poly.use_smooth = False
    ob = bpy.data.objects.new(name, mesh); (coll or ROOM_COLL).objects.link(ob)
    return ob

def grid(name, origin, u, v, w, h, mat, cell=0.22, uv=(1.0, 1.0), skip=None, coll=None):
    """A subdivided rectangle from `origin` along unit vectors u and v (app coordinates)."""
    nu, nv = max(1, round(w / cell)), max(1, round(h / cell))
    o, u, v = Vector(origin), Vector(u), Vector(v)
    verts, uvs, faces = [], [], []
    for j in range(nv + 1):
        for i in range(nu + 1):
            p = o + u * (w * i / nu) + v * (h * j / nv)
            verts.append(P(*p)); uvs.append((w * i / nu / uv[0], h * j / nv / uv[1]))
    for j in range(nv):
        for i in range(nu):
            if skip and skip(o + u * (w * (i + .5) / nu) + v * (h * (j + .5) / nv)): continue
            a = j * (nu + 1) + i
            faces.append((a, a + 1, a + nu + 2, a + nu + 1))
    return add_object(name, verts, faces, mat, uvs, coll)

def box(name, center, size, mat, cell=0.3, uv=1.0, coll=None):
    """An axis-aligned box made of six subdivided faces (app coordinates)."""
    cx, cy, cz = center; sx, sy, sz = (s / 2 for s in size)
    parts = [
        ((cx - sx, cy + sy, cz + sz), (1, 0, 0), (0, 0, -1), size[0], size[2]),   # top
        ((cx - sx, cy - sy, cz - sz), (1, 0, 0), (0, 0, 1), size[0], size[2]),    # bottom
        ((cx - sx, cy - sy, cz + sz), (1, 0, 0), (0, 1, 0), size[0], size[1]),    # front
        ((cx + sx, cy - sy, cz - sz), (-1, 0, 0), (0, 1, 0), size[0], size[1]),   # back
        ((cx + sx, cy - sy, cz + sz), (0, 0, -1), (0, 1, 0), size[2], size[1]),   # right
        ((cx - sx, cy - sy, cz - sz), (0, 0, 1), (0, 1, 0), size[2], size[1]),    # left
    ]
    obs = [grid(name, o, u, v, w, h, mat, cell, (uv, uv), coll=coll) for o, u, v, w, h in parts]
    return join(obs, name)

def join(obs, name):
    ctx = {"active_object": obs[0], "selected_editable_objects": obs, "selected_objects": obs, "object": obs[0]}
    with bpy.context.temp_override(**ctx): bpy.ops.object.join()
    obs[0].name = name
    return obs[0]

def tube(name, points, radius, mat, sides=8, coll=None):
    """A tube along a polyline (app coordinates)."""
    pts = [Vector(P(*p)) for p in points]; verts, faces = [], []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        ref = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
        n = t.cross(ref).normalized(); b = t.cross(n)
        for s in range(sides):
            a = 2 * math.pi * s / sides
            verts.append(p + (n * math.cos(a) + b * math.sin(a)) * radius)
    for i in range(len(pts) - 1):
        for s in range(sides):
            a, b2 = i * sides + s, i * sides + (s + 1) % sides
            faces.append((a, b2, b2 + sides, a + sides))
    ob = add_object(name, verts, faces, mat, coll=coll)
    for poly in ob.data.polygons: poly.use_smooth = True
    return ob

def line(a, b, n):
    return [tuple(Vector(a).lerp(Vector(b), i / n)) for i in range(n + 1)]

# ------------------------------------------------------------------ models
TEMPLATES = {}
def template(name):
    if name in TEMPLATES: return TEMPLATES[name]
    # "set#2" takes one plant out of a model that is a set of several, and centres it on its own base.
    base, _, pick = name.partition("#")
    path = os.path.join(MODELS, base + ".glb")
    if not os.path.exists(path): path = os.path.join(MODELS, "ph", base + ".glb")
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in new if o.type == "MESH"]
    if pick: meshes = [sorted(meshes, key=lambda o: o.name)[int(pick)]]
    for o in meshes:
        world = o.matrix_world.copy(); o.parent = None; o.matrix_world = world
    ob = join(meshes, "T_" + name) if len(meshes) > 1 else meshes[0]
    ob.data.transform(ob.matrix_world); ob.matrix_world = Matrix.Identity(4)
    for o in new:
        try:
            if o != ob: bpy.data.objects.remove(o)
        except ReferenceError: pass  # already removed by the join
    for c in list(ob.users_collection): c.objects.unlink(ob)
    TEMPL_COLL.objects.link(ob)
    if name == "lightbulb_01":  # switched on: the glass glows amber
        for slot in ob.material_slots:
            for node in slot.material.node_tree.nodes:
                if node.type == "BSDF_PRINCIPLED":
                    for link in list(node.inputs["Emission Color"].links): slot.material.node_tree.links.remove(link)
                    node.inputs["Emission Color"].default_value = (1.0, 0.6, 0.28, 1)
                    node.inputs["Emission Strength"].default_value = 9.0
    # Measured from the vertices: Blender's cached bounding box is stale right after a transform.
    co = np.zeros(len(ob.data.vertices) * 3, dtype=np.float32); ob.data.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    if pick:
        lo, hi = co.min(axis=0), co.max(axis=0)
        shift = Vector((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2]))
        ob.data.transform(Matrix.Translation(shift)); co = co + np.array(shift, dtype=np.float32)
    TEMPLATES[name] = (ob, Vector(co.min(axis=0)), Vector(co.max(axis=0)))
    return TEMPLATES[name]

def bounds(vectors):
    vs = list(vectors)
    return (Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs))),
            Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs))))

def box_corners(lo, hi, matrix):
    return [matrix @ Vector((x, y, z)) for x in (lo.x, hi.x) for y in (lo.y, hi.y) for z in (lo.z, hi.z)]

PLACED = []

class Item:
    def __init__(self, name, ob, label, lo, hi):
        self.name, self.ob, self.label = name, ob, label
        self.corners = box_corners(lo, hi, ob.matrix_world)
        self.lo, self.hi = bounds(self.corners)
        pts = [(c.x, c.y) for c in self.corners]
        self.hull = [Vector(pts[i]) for i in convex_hull_2d(pts)]
        self.ignore = set()
    @property
    def top(self): return self.hi.z
    def center(self): return (self.lo + self.hi) / 2

def put(name, pos, rot=0.0, fit=0.0, scale=1.0, tilt=0.0, roll=0.0, anchor="base", on=None, group=None, label=None, coll=None, check=True):
    """Places a copy of a model. `pos` is where its base centre goes (app coordinates); `on` stacks it
    on top of another item; `tilt` leans it about its width axis (positive = top face towards the
    viewer); `anchor` 'top' hangs it, 'origin' keeps the model's own origin (wall pieces)."""
    src, lo, hi = template(name)
    s = scale * (fit / max(hi.x - lo.x, hi.y - lo.y) if fit else 1.0)
    ob = src.copy(); ob.data = src.data.copy(); ob.name = label or name
    (coll or ROOM_COLL).objects.link(ob)
    if anchor == "origin": pivot = Vector((0, 0, 0))
    else: pivot = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, hi.z if anchor == "top" else lo.z))
    x, y, z = pos
    if on is not None: y = on.top
    local = Matrix.Rotation(rot, 4, "Z") @ Matrix.Rotation(tilt, 4, "X") @ Matrix.Rotation(-roll, 4, "Y") @ Matrix.Diagonal((s, s, s, 1)) @ Matrix.Translation(-pivot)
    ob.matrix_world = Matrix.Translation(P(x, y, z)) @ local
    bpy.context.view_layer.update()
    if anchor == "base" and (tilt or roll):  # a leaning object still rests on the surface
        low = min(c.z for c in box_corners(lo, hi, ob.matrix_world))
        ob.matrix_world = Matrix.Translation((0, 0, y - low)) @ ob.matrix_world
        bpy.context.view_layer.update()
    item = Item(name, ob, label or name, lo, hi)
    if on is not None: item.ignore.add(on)
    if group is not None: ob.parent = group; ob.matrix_parent_inverse = group.matrix_world.inverted()
    if check: PLACED.append(item)
    return item

def touching(a, *others):
    for b in others: a.ignore.add(b); b.ignore.add(a)

# ------------------------------------------------------------------ overlap checks
def sat_depth(h1, h2):
    """Penetration depth of two convex polygons (0 = apart)."""
    depth = 1e9
    for hull in (h1, h2):
        for i in range(len(hull)):
            e = hull[(i + 1) % len(hull)] - hull[i]
            if e.length < 1e-9: continue
            axis = Vector((-e.y, e.x)).normalized()
            a = [p.dot(axis) for p in h1]; b = [p.dot(axis) for p in h2]
            d = min(max(a), max(b)) - max(min(a), min(b))
            if d <= 0: return 0.0
            depth = min(depth, d)
    return depth

PROBLEMS = []
def check_overlaps(tolerance=0.012):
    for i, a in enumerate(PLACED):
        for b in PLACED[i + 1:]:
            if b in a.ignore or a in b.ignore: continue
            dz = min(a.hi.z, b.hi.z) - max(a.lo.z, b.lo.z)
            if dz <= tolerance: continue
            d = sat_depth(a.hull, b.hull)
            if d > tolerance: PROBLEMS.append(f"SOLAPE {a.label} / {b.label}: {min(d, dz) * 100:.1f} cm")
        if a.lo.x < -HX - 0.01 or a.hi.x > HX + 0.01 or -a.hi.y < BACK - 0.01 or -a.lo.y > FRONT + 0.01 or a.lo.z < -0.02 or a.hi.z > H + 0.02:
            PROBLEMS.append(f"FUERA DEL CUARTO {a.label}")

def check_wedge(item, k, margin=0.015):
    """Everything standing on step k must stay inside the step's own wedge: that is what guarantees
    it cannot poke through the neighbouring steps."""
    a, half = step_angle(k), STAIR["step"] / 2
    for c in item.corners:
        x, z = c.x, -c.y
        r = math.hypot(x, z); d = math.atan2(z, x) - a
        d = (d + math.pi) % (2 * math.pi) - math.pi
        side = r * math.sin(half - abs(d)) if abs(d) < half else -r * math.sin(abs(d) - half)
        if side < margin or r > STAIR["R"] - 0.09 or r < STAIR["col"] + 0.02:
            PROBLEMS.append(f"ESCALON {k}: {item.label} se sale ({side * 100:.1f} cm del borde, r={r:.2f})"); return
    if item.lo.z < step_top(k) - 0.01: PROBLEMS.append(f"ESCALON {k}: {item.label} atraviesa el escalon")

def check_spot(label, pos, radius=0.17, height=0.39, k=None, support=None):
    """Don Tempo turns to face the camera, so his place is checked as a cylinder."""
    x, y, z = pos
    if k is not None:
        r = math.hypot(x, z); d = math.atan2(z, x) - step_angle(k); d = (d + math.pi) % (2 * math.pi) - math.pi
        if r * math.sin(STAIR["step"] / 2 - abs(d)) < radius + 0.01 or r + radius > STAIR["R"] - 0.09:
            PROBLEMS.append(f"DON TEMPO {label}: no cabe en el escalon {k}")
    c = Vector((x, -z))
    for it in PLACED:
        if it is support: continue
        if min(it.hi.z, y + height) - max(it.lo.z, y) <= 0.01: continue
        ring = [c + Vector((math.cos(i * math.pi / 6), math.sin(i * math.pi / 6))) * radius for i in range(12)]
        if sat_depth(ring, it.hull) > 0.01: PROBLEMS.append(f"DON TEMPO {label}: choca con {it.label}")

# ------------------------------------------------------------------ scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
ROOM_COLL = bpy.data.collections.new("cuarto"); scene.collection.children.link(ROOM_COLL)
FIRST_COLL = bpy.data.collections.new("inicio"); scene.collection.children.link(FIRST_COLL)
TEMPL_COLL = bpy.data.collections.new("plantillas")  # not linked to the scene: never rendered or exported
HELPER_COLL = bpy.data.collections.new("ayuda"); scene.collection.children.link(HELPER_COLL)

M = dict(
    brick=material("ladrillo", tex_brick(), rough=0.95),
    concrete=material("cemento", tex_concrete(), rough=0.85),
    floor=material("parquet", bpy.data.images.load(os.path.join(MODELS, "..", "texturas", "herringbone_parquet_diff_2k.jpg")), rough=0.5),
    ceiling=material("techo", tex_wood("madera-techo", (0.20, 0.12, 0.075)), rough=0.9),
    beam=material("viga", tex_wood("madera-viga", (0.27, 0.16, 0.095), planks=4), rough=0.85),
    tread=material("peldano", tex_wood("madera-peldano", (0.46, 0.28, 0.16), planks=5), rough=0.55),
    rug=material("alfombra", tex_rug(), rough=1.0),
    iron=material("hierro", color=(0.035, 0.032, 0.03), rough=0.42, metal=0.85),
    steel=material("acero", color=(0.16, 0.14, 0.125), rough=0.45, metal=0.85),
    cable=material("cable", color=(0.012, 0.011, 0.01), rough=0.55),
    sky=material("claraboya", color=(1, 0.86, 0.62), emit=((1, 0.82, 0.58), 2.2)),
    paper=material("papel", color=(0.8, 0.75, 0.66), rough=0.85),
    brass=material("laton", color=(0.55, 0.38, 0.14), rough=0.35, metal=0.9),
    bulb=material("bombilla", color=(1.0, 0.72, 0.4), emit=((1.0, 0.62, 0.3), 14.0)),
)

def build_room():
    depth = FRONT - BACK
    parts = [
        grid("piso", (-HX, 0, FRONT), (1, 0, 0), (0, 0, -1), 2 * HX, depth, M["floor"], 0.2, (2.4, 2.4)),
        grid("pared-fondo", (-HX, 0, BACK), (1, 0, 0), (0, 1, 0), 2 * HX, H, M["brick"], 0.22, (1.84, 1.2)),
        grid("pared-izq", (-HX, 0, FRONT), (0, 0, -1), (0, 1, 0), depth, H, M["brick"], 0.22, (1.84, 1.2)),
        grid("pared-der", (HX, 0, BACK), (0, 0, 1), (0, 1, 0), depth, H, M["brick"], 0.22, (1.84, 1.2)),
        grid("pared-frente", (HX, 0, FRONT), (-1, 0, 0), (0, 1, 0), 2 * HX, H, M["brick"], 0.22, (1.84, 1.2)),
        grid("techo", (-HX, H, BACK), (1, 0, 0), (0, 0, 1), 2 * HX, depth, M["ceiling"], 0.22, (2.2, 2.2),
             skip=lambda p: abs(p.x) < HOLE and abs(p.z) < HOLE),
    ]
    # The stairwell: four walls going up from the opening, and the skylight that closes it.
    top = H + 1.5
    for name, o, u in (("hueco-n", (-HOLE, H, -HOLE), (1, 0, 0)), ("hueco-e", (HOLE, H, -HOLE), (0, 0, 1)),
                       ("hueco-s", (HOLE, H, HOLE), (-1, 0, 0)), ("hueco-o", (-HOLE, H, HOLE), (0, 0, -1))):
        parts.append(grid(name, o, u, (0, 1, 0), 2 * HOLE, top - H, M["brick"], 0.25, (1.84, 1.2)))
    parts.append(grid("claraboya", (-HOLE, top, -HOLE), (1, 0, 0), (0, 0, 1), 2 * HOLE, 2 * HOLE, M["sky"], 0.6))
    # Frame of the opening, joists (interrupted at the opening) and pipes.
    for cx, cz, sx, sz in ((0, -HOLE, 2 * HOLE + 0.3, 0.14), (0, HOLE, 2 * HOLE + 0.3, 0.14), (-HOLE, 0, 0.14, 2 * HOLE), (HOLE, 0, 0.14, 2 * HOLE)):
        parts.append(box("marco", (cx, H - 0.13, cz), (sx, 0.26, sz), M["beam"], uv=1.4))
    x = -4.55
    while x < 4.6:
        spans = [(BACK, -HOLE - 0.07), (HOLE + 0.07, FRONT)] if abs(x) < HOLE + 0.1 else [(BACK, FRONT)]
        for a, b in spans: parts.append(box("vigueta", (x, H - 0.1, (a + b) / 2), (0.16, 0.2, b - a), M["beam"], uv=1.4))
        x += 1.3
    for px, r in ((-4.05, 0.07), (-3.8, 0.045), (4.1, 0.06)):
        parts.append(tube("tubo", line((px, H - 0.3, BACK), (px, H - 0.3, FRONT), 40), r, M["steel"], 10))
    parts.append(tube("tubo", line((-HX, H - 0.42, BACK + 0.3), (HX, H - 0.42, BACK + 0.3), 40), 0.07, M["steel"], 10))
    return parts

def build_stair():
    R, col, rise, half = STAIR["R"], STAIR["col"], STAIR["rise"], STAIR["step"] / 2 * 1.03
    parts = [tube("columna", line((0, 0, 0), (0, H + 0.9, 0), 24), col, M["iron"], 14)]
    for k in range(STAIR["N"]):
        a, y = step_angle(k), step_top(k)
        verts, uvs, faces = [], [], []
        rings, segs = 6, 5
        for layer_y in (y, y - 0.045):
            for i in range(rings + 1):
                r = col + (R - col) * i / rings
                for j in range(segs + 1):
                    ang = a - half + 2 * half * j / segs
                    verts.append(P(math.cos(ang) * r, layer_y, math.sin(ang) * r)); uvs.append((r / 0.9, (ang - a) * r / 0.9))
        n = (rings + 1) * (segs + 1)
        for i in range(rings):
            for j in range(segs):
                q = i * (segs + 1) + j
                faces.append((q, q + segs + 1, q + segs + 2, q + 1))                  # top
                faces.append((n + q, n + q + 1, n + q + segs + 2, n + q + segs + 1))  # underside
        for i in range(rings):  # the two straight edges
            for j in (0, segs):
                q = i * (segs + 1) + j
                faces.append((q, n + q, n + q + segs + 1, q + segs + 1) if j else (q, q + segs + 1, n + q + segs + 1, n + q))
        for j in range(segs):   # outer edge
            q = rings * (segs + 1) + j
            faces.append((q, n + q, n + q + 1, q + 1))
        parts.append(add_object(f"peldano-{k}", verts, faces, M["tread"], uvs))
        # iron bracket under the tread and a baluster on its lower edge, between two steps
        edge = a - STAIR["step"] / 2
        parts.append(tube("soporte", line((math.cos(a) * col, y - 0.075, math.sin(a) * col), (math.cos(a) * (R - 0.04), y - 0.075, math.sin(a) * (R - 0.04)), 6), 0.022, M["iron"], 6))
        bx, bz = math.cos(edge) * (R - 0.05), math.sin(edge) * (R - 0.05)
        parts.append(tube("balaustre", line((bx, y - rise, bz), (bx, y - rise / 2 + 0.92, bz), 6), 0.012, M["iron"], 6))
    rail = []
    for i in range(STAIR["N"] * 6 + 1):
        k = i / 6 - 0.5
        rail.append((math.cos(step_angle(k)) * (R - 0.05), step_top(k) - rise / 2 + 0.92, math.sin(step_angle(k)) * (R - 0.05)))
    parts.append(tube("pasamanos", rail, 0.024, M["iron"], 8))
    return parts

def on_step(k, r, t=0.0):
    """A point on step k: r metres from the axis, t metres sideways."""
    a = step_angle(k)
    return (math.cos(a) * r - math.sin(a) * t, step_top(k), math.sin(a) * r + math.cos(a) * t)

def empty(name, pos, coll):
    e = bpy.data.objects.new(name, None); e.location = P(*pos); coll.objects.link(e)
    bpy.context.view_layer.update()
    return e

# station -> step. Steps 12–17 and 0–5 face the front of the room.
STEPS = {1: 14, 2: 12, 3: 4, 4: 2, 5: 0}
TEMPO_STEPS = {1: 15, 2: 13, 3: 5, 4: 3, 5: 1}
STATION = {}
SPOTS = {}

def build_stations():
    """Every station object stands up and faces the viewer, so it reads from across the room."""
    C = FIRST_COLL
    # 01 Choose your chords: the MIDI keyboard propped up against a small amp.
    k = STEPS[1]; g = empty("estacion-1", on_step(k, 1.0), C)
    amp = put("amplificador", on_step(k, 0.86), outward(k), scale=0.62, group=g, label="ampli-escalera", coll=C)
    midi = put("controlador-midi", on_step(k, 1.105), outward(k), scale=0.8, tilt=math.radians(52), group=g, label="teclado-midi", coll=C)
    phones = put("audifonos", on_step(k, 0.86), outward(k) + 0.5, scale=0.8, on=amp, group=g, label="audifonos-escalera", coll=C)
    touching(midi, amp)
    STATION[1] = (g, [amp, midi, phones])
    # 02 Keep your songs: a boombox standing up, with two big cassettes leaning on its front.
    k = STEPS[2]; g = empty("estacion-2", on_step(k, 1.0), C)
    box_ = put("boombox", on_step(k, 0.975), outward(k), scale=0.62, group=g, label="radiocasete-escalera", coll=C)
    items = [box_]
    for j, t in enumerate((-0.118, 0.118)):
        c = put("casete-a" if j == 0 else "casete-b", on_step(k, 1.082, t), outward(k), scale=2.2, tilt=-math.radians(20),
                group=g, label=f"casete-{j}", coll=C)
        touching(c, box_); items.append(c)
    STATION[2] = (g, items)
    # 03 Build the song: a small cork board leaning on a cardboard box.
    k = STEPS[3]; g = empty("estacion-3", on_step(k, 1.0), C)
    crate = put("cardboard_box_01", on_step(k, 0.80), outward(k) + math.pi / 2, scale=0.62, group=g, label="caja-escalera", coll=C)
    cork = put("corcho", on_step(k, 1.065), outward(k), scale=0.5, tilt=-math.radians(17), group=g, label="corcho-escalera", coll=C)
    touching(cork, crate)
    STATION[3] = (g, [crate, cork])
    # 04 Find the mood: the record player, lid open.
    k = STEPS[4]; g = empty("estacion-4", on_step(k, 1.0), C)
    STATION[4] = (g, [put("tocadiscos", on_step(k, 1.09), outward(k), scale=0.6, group=g, label="tocadiscos-escalera", coll=C)])
    # 05 Lay down a beat: the drum machine, propped up against a box like the keyboard.
    k = STEPS[5]; g = empty("estacion-5", on_step(k, 1.0), C)
    crate = put("cardboard_box_01", on_step(k, 0.80), outward(k) + math.pi / 2, scale=0.62, group=g, label="caja-ritmos-apoyo", coll=C)
    drum = put("caja-ritmos", on_step(k, 1.075), outward(k), scale=1.15, tilt=math.radians(50), group=g, label="caja-ritmos", coll=C)
    touching(drum, crate)
    STATION[5] = (g, [crate, drum])
    for i, (g, items) in STATION.items():
        for it in items: check_wedge(it, STEPS[i])
    # Settings: the old radio on its own table at the foot of the stair; Don Tempo waits on a crate beside it.
    g = empty("ajustes", (-1.95, 0, 2.55), C)
    table = put("side_table_01", (-1.95, 0, 2.55), 0.45, group=g, label="mesa-radio", coll=C)
    radio = put("vintage_radio_transceiver", (-1.95, 0, 2.55), 0.45, fit=0.5, on=table, group=g, label="radio", coll=C)
    crate = put("wooden_crate_01", (-1.2, 0, 3.1), 0.2, scale=0.9, label="cajon-tempo", coll=C)
    STATION["ajustes"] = (g, [table, radio])
    SPOTS["home"] = ((-1.2, crate.top, 3.1), dict(support=crate))
    for i, k in TEMPO_STEPS.items(): SPOTS[f"step-{i}"] = (on_step(k, 0.98), dict(k=k))

LIGHTS = []   # for the bake
GLOWS = []    # where the app draws a soft halo: [x, y, z, size]
AMBER = (1.0, 0.64, 0.34)

OBSTACLES = []
def lamp(pos, watts, color=AMBER, radius=0.07, glow=0.55, lit=True, obstacle=True):
    """A light for the bake. Every one of them is switched on: it gets a glowing bulb and a halo."""
    LIGHTS.append((pos, watts, color, radius))
    if obstacle: OBSTACLES.append(pos)
    if glow: GLOWS.append([round(c, 3) for c in pos] + [glow])
    if lit: lathe("bombilla-luz", pos, [(0, 0.03), (0.02, 0.022), (0.03, 0), (0.02, -0.022), (0, -0.03)], M["bulb"])
def lathe(name, pos, profile, mat, sides=12, coll=None):
    """A shape of revolution around the vertical axis; `profile` is a list of (radius, height)."""
    x, y, z = pos; verts, faces = [], []
    for r, h in profile:
        for s in range(sides):
            a = 2 * math.pi * s / sides
            verts.append(P(x + math.cos(a) * r, y + h, z + math.sin(a) * r))
    for i in range(len(profile) - 1):
        for s in range(sides):
            a, b = i * sides + s, i * sides + (s + 1) % sides
            faces.append((a, a + sides, b + sides, b))
    ob = add_object(name, verts, faces, mat, coll=coll)
    for poly in ob.data.polygons: poly.use_smooth = True
    return ob

BULB_SCALE = 1.7
def hanging_bulb(x, z, y=2.28, watts=42, turn=0.0):
    """A bare filament bulb in a pull-chain socket on a cord, as in the reference image (Poly Haven models)."""
    s = BULB_SCALE
    put("lightbulb_01", (x, y - 0.05 * s, z), turn, scale=s, roll=math.pi, anchor="top", label="bombilla", check=False)
    top = y + 0.05 * s + SOCKET_BODY * s
    put("pull_chain_light_socket", (x, top, z), turn, scale=s, anchor="top", label="portalamparas", check=False)
    tube("cordon", line((x, H - 0.02, z), (x, top - 0.01, z), 4), 0.006, M["cable"], 5)
    lamp((x, y, z), watts, glow=0.6, lit=False)
SOCKET_BODY = 0.06  # how far above the bulb's cap the socket's top sits, in the model's own metres

CORNERS = {}
def build_room_objects():
    # ---- 01 the desk with the computer, against the left wall (front-left, as in the reference)
    desk = put("computadora-estudio", (-HX + 0.40, 0, 1.9), math.pi / 2, label="escritorio")
    put("wooden_stool_01", (-HX + 1.45, 0, 1.75), 0.4, label="taburete-escritorio")
    put("lampara-pie", (-HX + 0.32, 0, 0.72), 0, label="lampara-escritorio"); lamp((-HX + 0.32, 1.36, 0.72), 60, glow=0.75)
    grid("alfombra-escritorio", (-HX + 0.6, 0.012, 2.9), (0, 0, -1), (1, 0, 0), 2.2, 1.5, M["rug"], 0.2, (2.2, 1.5))
    CORNERS[1] = dict(pos=(-HX + 2.75, 1.38, 2.95), target=(-HX + 0.5, 1.02, 2.7), fov=44, tempo=(-HX + 0.70, 0.76, 2.43), support=desk,
                      enter=dict(pos=(-HX + 1.0, 1.06, 1.9), target=(-HX + 0.3, 1.05, 1.9), fov=30))
    put("potted_plant_01", (-HX + 0.42, 0, 3.02), 0.4, label="planta-escritorio")
    # ---- left wall, towards the back: records, guitar, bass and their amp
    vinyl = put("estante-vinilos", (-HX + 0.34, 0, -0.95), math.pi / 2, label="estante-vinilos")
    put("potted_plant_04", (-HX + 0.34, 0, -1.2), 0, on=vinyl, scale=1.3, label="plantita-vinilos")
    put("guitarra-electrica", (-HX + 0.3, 0, -2.2), math.pi / 2, label="guitarra-1")
    put("bajo-electrico", (-HX + 0.23, 0, -2.78), math.pi / 2, tilt=-math.radians(8), label="bajo")
    gamp = put("amplificador", (-HX + 0.36, 0, -3.45), math.pi / 2 + 0.25, label="ampli-guitarra")
    put("cassette_player", (-HX + 0.36, 0, -3.45), 0.8, on=gamp, scale=1.2, tilt=-math.pi / 2, label="walkman-ampli")
    # Added 2026-11-18 (the author's models): a light-blue electric guitar leaning between the guitar and
    # the records, and the old fridge in the back-left corner (the amp stack with its red guitar is on the right wall).
    put("guitarra-electrica-3", (-HX + 0.2, 0, -1.72), math.pi / 2, tilt=-math.radians(8), label="guitarra-3")
    put("refri", (-3.38, 0, BACK + 0.38), 0.0, scale=0.93, label="refri")
    # A tripod floor lamp lights the left side, between the records and the desk.
    put("lampara-tripode", (-3.3, 0, 0.2), 0.3, label="lampara-tripode"); lamp((-3.3, 1.4, 0.2), 55, glow=0.75)
    # ---- 02 the cassette shelf at the back wall
    put("lampara-pie", (-2.75, 0, BACK + 0.36), 0, label="lampara-fondo"); lamp((-2.75, 1.36, BACK + 0.36), 60, glow=0.75)
    shelf = put("estante-casetes", (-1.55, 0, BACK + 0.2), 0, label="estante-casetes")
    cabinet = put("vintage_cabinet_01", (-0.3, 0, BACK + 0.19), 0, fit=0.95, label="armario")
    put("boombox", (-0.3, 0, BACK + 0.2), 0, fit=0.6, on=cabinet, label="radiocasete")
    CORNERS[2] = dict(pos=(-1.95, 1.3, BACK + 2.6), target=(-2.05, 0.98, BACK + 0.1), fov=44, tempo=(-1.55, shelf.top, BACK + 0.22), support=shelf,
                      enter=dict(pos=(-1.55, 1.12, BACK + 1.15), target=(-1.55, 1.1, BACK + 0.2), fov=32))
    put("guitarra-electrica-2", (0.85, 0, BACK + 0.3), 0.15, label="guitarra-2")
    put("guitarra-acustica", (0.42, 0, BACK + 0.24), 0.0, tilt=-math.radians(8), label="guitarra-acustica")
    # ---- 04 the lounge: sofa, round table with the big record player, armchair and ottoman
    # The round table sits a little left of the sofa's centre, to leave room for the amp stack.
    put("Sofa_01", (2.75, 0, BACK + 0.5), 0, fit=2.0, label="sofa")
    ctable = put("coffee_table_round_01", (2.43, 0, BACK + 1.85), 0, fit=1.0, label="mesa-centro")
    put("tocadiscos", (2.27, 0, BACK + 1.85), 0, scale=0.75, on=ctable, label="tocadiscos-mesa")
    grid("alfombra-sala", (1.25, 0.012, BACK + 2.8), (1, 0, 0), (0, 0, -1), 3.0, 2.0, M["rug"], 0.2, (3.0, 2.0))
    put("mid_century_lounge_chair", (0.95, 0, BACK + 1.25), 0.75, scale=0.9, label="butaca")
    put("hanging_industrial_lamp", (2.43, H, BACK + 1.85), 0, anchor="top", label="lampara-sala", check=False); lamp((2.43, 1.74, BACK + 1.85), 75, glow=0.7)
    CORNERS[4] = dict(pos=(1.75, 1.38, 0.0), target=(2.9, 0.62, BACK + 1.5), fov=46, tempo=(2.72, ctable.top, BACK + 1.95), support=ctable)
    # ---- right wall: a work table with an old TV and a laptop, then 03 the big cork board
    mdesk = put("metal_office_desk", (HX - 0.4, 0, -0.45), -math.pi / 2, fit=1.5, label="mesa-metal")
    # The table stands half a metre towards the front, with the TV at its front end, so from the stairs
    # nothing hides the amp stack.
    put("Television_01", (HX - 0.4, 0, -0.05), -math.pi / 2 + 0.25, on=mdesk, scale=0.85, label="tele")
    put("classic_laptop", (HX - 0.45, 0, -0.7), -math.pi / 2 - 0.2, on=mdesk, scale=0.75, label="portatil")
    put("wooden_stool_01", (HX - 1.3, 0, 1.75), 1.1, label="taburete-mesa")  # out of the way of the amp stack
    # The amp stack with its red guitar stands against the right wall, between the work table and the
    # rustic shelf, where a floor plant used to be: in the back-left corner it hid the fridge.
    put("ampli-con-guitarra", (HX - 0.68, 0, -2.25), -math.pi / 2, scale=0.94, label="ampli-con-guitarra")
    # The rustic shelf against the right wall, in the corner behind the sofa (added 2026-11-18).
    rshelf = put("estante-rustico", (HX - 0.2, 0, BACK + 0.6), -math.pi / 2, label="estante-rustico")
    put("potted_plant_04", (HX - 0.2, 0, BACK + 0.45), 0.8, on=rshelf, scale=1.3, label="plantita-estante")
    put("corcho", (HX - 0.045, 0.95, 1.55), -math.pi / 2, scale=1.5, label="corcho-pared", check=False)
    stable = put("side_table_01", (HX - 0.34, 0, 2.75), -math.pi / 2, label="mesa-corcho")
    CORNERS[3] = dict(pos=(HX - 2.9, 1.52, 1.9), target=(HX, 1.36, 1.5), fov=44, tempo=(HX - 0.34, stable.top, 2.75), support=stable)
    put("wooden_crate_01", (HX - 0.38, 0, 0.74), -math.pi / 2, label="cajon-corcho")
    put("book_encyclopedia_set_01", (HX - 0.38, 0, 0.74), -math.pi / 2, on=PLACED[-1], fit=0.5, label="enciclopedia")
    # ---- 05 the drum kit, front-right, with its amp and microphone
    put("bateria", (2.55, 0, 4.3), -2.35, label="bateria")
    amp = put("amplificador", (HX - 0.42, 0, 3.7), -1.75, label="ampli-bateria")
    put("microfono", (HX - 0.75, 0, 4.95), math.pi / 2, scale=0.8, label="microfono")
    grid("alfombra-bateria", (1.7, 0.012, 5.45), (1, 0, 0), (0, 0, -1), 2.5, 2.4, M["rug"], 0.2, (2.5, 2.4))
    CORNERS[5] = dict(pos=(0.7, 1.5, 2.0), target=(3.05, 0.72, 3.7), fov=48, tempo=(HX - 0.42, amp.top, 3.7), support=amp)
    # ---- front-left: a sofa, the big keyboard on its stand and boxes, so the foreground is lived in
    put("sofa-b", (-HX + 0.47, 0, 4.4), math.pi / 2, label="sofa-izq")
    put("teclado", (-2.55, 0, 4.75), 2.7, label="teclado-grande")
    put("cardboard_box_01", (-1.25, 0, 5.15), 0.5, label="caja-carton")
    put("Ottoman_01", (-2.75, 0, 3.35), 0.5, scale=0.8, label="puf")
    grid("alfombra-centro", (-1.7, 0.012, 4.75), (1, 0, 0), (0, 0, -1), 3.4, 2.5, M["rug"], 0.2, (3.4, 2.5))
    # ---- small things that make it lived in: cushions, a suitcase, a clock, a film camera
    put("throw_pillows_01", (2.3, 0.5, BACK + 0.55), 0.1, scale=0.8, label="cojines-sofa", check=False)
    put("throw_pillows_01", (-HX + 0.5, 0.42, 4.75), math.pi / 2 - 0.1, scale=0.8, label="cojines-izq", check=False)
    put("vintage_suitcase", (1.42, 0, BACK + 0.2), 0, scale=0.38, label="maleta")
    put("alarm_clock_01", (HX - 0.25, 0, -1.08), -math.pi / 2 + 0.3, on=mdesk, scale=1.3, label="despertador")
    put("vintage_video_camera", (0.09, 0, BACK + 0.2), 0.4, on=cabinet, scale=1.3, label="camara-cine")
    # ---- green: planter boxes with ferns and calatheas along the walls
    for tag, (x, z, rot), plants in (("corcho", (HX - 0.24, 1.55, -math.pi / 2), ("fern_02#0", "fern_02#1", "calathea_orbifolia_01#0")),
                                     ("vinilos", (-HX + 0.24, 0.02, math.pi / 2), ("calathea_orbifolia_01#1", "fern_02#2", "calathea_orbifolia_01#2")),
                                     ("bateria", (HX - 0.24, 4.38, -math.pi / 2), ("fern_02#1", "calathea_orbifolia_01#0", "fern_02#0"))):
        planter = put("planter_box_01", (x, 0, z), rot, scale=0.85, label=f"jardinera-{tag}")
        for i, plant in enumerate(plants):
            put(plant, (x, planter.top - 0.07, z + (i - 1) * 0.24), 1.3 * i, fit=0.5, label=f"planta-{tag}-{i}", check=False)
    # ---- lights: caged lamps, wall lamps and bare bulbs on cords all over the ceiling. All switched on.
    for i, (x, z) in enumerate(((2.85, 3.9), (-3.0, 2.3))):
        put("caged_hanging_light", (x, H - 0.2, z), 0.4 * i, anchor="top", label=f"colgante-{i}", check=False); lamp((x, 2.22, z), 85, glow=0.8)
    put("industrial_wall_lamp", (-HX, 2.0, 4.4), math.pi / 2, anchor="origin", label="aplique-izq", check=False); lamp((-HX + 0.2, 1.93, 4.4), 36, glow=0.5)
    put("industrial_wall_lamp", (HX, 2.05, -3.0), -math.pi / 2, anchor="origin", label="aplique-der", check=False); lamp((HX - 0.2, 1.98, -3.0), 36, glow=0.5)
    put("industrial_wall_lamp", (HX, 2.1, 4.75), -math.pi / 2, anchor="origin", label="aplique-bateria", check=False); lamp((HX - 0.2, 2.03, 4.75), 36, glow=0.5)
    for x, z in ((-2.3, -2.05), (-0.6, -2.9), (1.9, -2.2), (3.3, -0.6), (-2.6, 0.3), (3.5, 1.0), (-1.3, 4.2), (0.2, -2.0), (-3.3, 4.9), (3.6, 2.6)):
        hanging_bulb(x, z, 2.2 + 0.25 * rng.random())
    lamp((-1.55, 2.5, BACK + 0.45), 14, (1.0, 0.45, 0.2), glow=0, lit=False, obstacle=False)  # the neon sign
    # ---- wall pieces
    put("wall_clock", (2.0, 2.45, BACK), 0, anchor="origin", label="reloj", check=False)
    put("hanging_picture_frame_01", (-HX + 1.0, 1.8, BACK), 0, anchor="origin", label="cuadro-fondo", check=False)
    put("hanging_picture_frame_02", (HX, 1.85, 0.3), -math.pi / 2, anchor="origin", label="cuadro-der", check=False)
    put("hanging_picture_frame_03", (-HX, 1.75, -3.3), math.pi / 2, anchor="origin", label="cuadro-izq", check=False)
    # Invented posters: flat sheets on the walls; the app draws them.
    posters = [((-HX + 0.012, 1.75, -1.75), math.pi / 2, 0.62), ((-HX + 0.012, 1.85, 3.85), math.pi / 2, 0.7),
               ((0.25, 1.8, BACK + 0.012), 0, 0.62), ((1.2, 1.72, BACK + 0.012), 0, 0.55),
               ((HX - 0.012, 1.8, -1.8), -math.pi / 2, 0.62), ((HX - 0.012, 1.78, -3.55), -math.pi / 2, 0.55),
               ((-HX + 0.012, 1.7, -0.75), math.pi / 2, 0.5), ((3.45, 1.85, BACK + 0.012), 0, 0.6),
               ((-HX + 0.012, 2.25, 1.3), math.pi / 2, 0.55), ((-HX + 0.012, 2.3, -2.5), math.pi / 2, 0.55),
               ((-0.45, 2.2, BACK + 0.012), 0, 0.5), ((2.65, 1.75, BACK + 0.012), 0, 0.55),
               ((HX - 0.012, 2.0, -0.75), -math.pi / 2, 0.55), ((HX - 0.012, 1.9, 3.35), -math.pi / 2, 0.6)]
    for i, (pos, rot, w) in enumerate(posters):
        h = w * 1.4; c, s = math.cos(rot), math.sin(rot)
        right = Vector((c, 0, -s))
        o = Vector(pos) - right * (w / 2) - Vector((0, h / 2, 0))
        grid(f"poster-{i}", o, right, (0, 1, 0), w, h, M["paper"], 0.25, (w, h), coll=FIRST_COLL)
    POSTERS.append(len(posters))
    # ---- cables only where they go somewhere: guitar to its amp, microphone to the drum amp
    def cable(points):
        pts = [Vector((x, 0.018, z)) for x, z in points]; smooth = []
        for i in range(len(pts) - 1):
            p0, p1, p2, p3 = pts[max(i - 1, 0)], pts[i], pts[i + 1], pts[min(i + 2, len(pts) - 1)]
            for s in range(10):
                t = s / 10
                smooth.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
        smooth.append(pts[-1])
        tube("cable", [tuple(p) for p in smooth], 0.007, M["cable"], 6)
    cable([(-HX + 0.5, -2.15), (-HX + 0.95, -2.5), (-HX + 0.98, -3.05), (-HX + 0.62, -3.38)])
    cable([(HX - 0.75, 4.7), (HX - 0.4, 4.45), (HX - 0.45, 4.0)])

POSTERS = []

build_room(); build_stair(); build_stations(); build_room_objects()
bpy.context.view_layer.update()

for i, c in CORNERS.items(): SPOTS[f"corner-{i}"] = (c["tempo"], dict(support=c["support"]))
check_overlaps()
for label, (pos, kw) in SPOTS.items(): check_spot(label, pos, **kw)
print("\n==== REVISION DE SOLAPES ====")
print("\n".join(PROBLEMS) if PROBLEMS else "Sin solapes.")
print("==== %d objetos colocados ====\n" % len(PLACED))
if "planta" in ARGS:  # floor plan of every checked item, to find free spots (app coordinates: x, z)
    json.dump([dict(label=it.label, hull=[[round(p.x, 3), round(-p.y, 3)] for p in it.hull], y=[round(it.lo.z, 2), round(it.hi.z, 2)])
               for it in PLACED], open(os.path.join(OUT, "planta.json"), "w"))

# ------------------------------------------------------------------ lights (only for the bake)
lamp_objs = []
for i, (pos, watts, color, radius) in enumerate(LIGHTS):
    data = bpy.data.lights.new(f"luz-{i}", "POINT"); data.energy = watts; data.color = color; data.shadow_soft_size = radius
    ob = bpy.data.objects.new(f"luz-{i}", data); ob.location = P(*pos); HELPER_COLL.objects.link(ob); lamp_objs.append(ob)
sky = bpy.data.lights.new("cielo", "AREA"); sky.shape = "SQUARE"; sky.size = 2 * HOLE - 0.3; sky.energy = 520; sky.color = (1.0, 0.8, 0.56)
sky_ob = bpy.data.objects.new("cielo", sky); sky_ob.location = P(0, H + 1.35, 0); HELPER_COLL.objects.link(sky_ob)
world = bpy.data.worlds.new("mundo"); world.use_nodes = True; scene.world = world
world.node_tree.nodes["Background"].inputs[0].default_value = (0.05, 0.03, 0.018, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.3

scene.render.engine = "CYCLES"
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("HIP", "OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = kind; prefs.get_devices()
            gpus = [d for d in prefs.devices if d.type == kind]
            if gpus:
                for d in prefs.devices: d.use = d.type == kind
                scene.cycles.device = "GPU"; print("GPU:", kind, gpus[0].name); break
        except Exception: pass
except Exception as error: print("sin GPU:", error)

# ------------------------------------------------------------------ camera poses (the app reads them from escenario.json)
def group_box(items):
    return bounds([v for it in items for v in (it.lo, it.hi)])

POSES = {"home": dict(pos=(0.25, 1.62, 5.3), target=(0.25, 1.42, 0), fov=54)}
ANCHORS = {}
for i, (g, items) in STATION.items():
    lo, hi = group_box(items)
    centre = (lo + hi) / 2
    ANCHORS[str(i)] = to_three(Vector((centre.x, centre.y, hi.z + 0.07)))
    if i == "ajustes": continue
    k = STEPS[i]; a = step_angle(k)
    radial = Vector((math.cos(a), 0, math.sin(a)))
    d = radial.lerp(Vector((0, 0, 1)), 0.5); d.y = 0; d.normalize()
    target = Vector(to_three(centre)) + Vector((0, 0.02, 0))
    right = Vector((d.z, 0, -d.x))
    target += right * 0.5                       # the object sits left of centre: the title is on the right
    pos = target + d * {1: 2.6, 2: 2.0, 3: 2.4, 4: 2.3, 5: 2.2}[i] + Vector((0, {1: 0.36, 2: 0.4, 3: 0.5, 4: 0.75, 5: 0.7}[i], 0))
    POSES[f"stop-{i}"] = dict(pos=tuple(pos), target=tuple(target), fov=40)
for i, c in CORNERS.items():
    POSES[f"corner-{i}"] = dict(pos=c["pos"], target=c["target"], fov=c["fov"])
    if "enter" in c: POSES[f"enter-{i}"] = c["enter"]

def route_hits(points, clearance=0.55, body=0.14):
    """What a camera flying through these points would brush: lamps, furniture or the stair itself."""
    hit = {}
    for p in points:
        if math.hypot(p.x, p.z) < STAIR["R"] + 0.3: hit["la escalera"] = 0
        for (x, y, z) in OBSTACLES:
            flat = math.hypot(p.x - x, p.z - z)
            d = flat if p.y > y - 0.25 else math.sqrt(flat ** 2 + (y - 0.1 - p.y) ** 2)
            if d < clearance: hit[f"la lampara en ({x:.2f}, {y:.2f}, {z:.2f})"] = 0
        q = P(p.x, p.y, p.z)
        for it in PLACED:
            if all(it.lo[a] - body < q[a] < it.hi[a] + body for a in range(3)): hit[it.label] = 0
        if abs(p.x) > HX - 0.25 or p.z < BACK + 0.25 or p.z > FRONT - 0.2: hit["la pared"] = 0
    return sorted(hit)

def curve(a, c, b):
    return [a * (1 - t) ** 2 + c * 2 * t * (1 - t) + b * t * t for t in (i / 32 for i in range(33))]

VIAS = {}
def check_camera():
    """The camera must never brush a lamp, the stair or a piece of furniture. Its routes are the ones the
    app flies (Rig.tsx): stop to stop in a straight line, each stop to its corner on a curve through a
    control point chosen here (the first one that clears everything, going round the stair if needed),
    and corner to its close-up."""
    def seg(a, b): return [Vector(a).lerp(Vector(b), i / 32) for i in range(33)]
    routes = {}
    stops = ["home"] + [f"stop-{i}" for i in range(1, 6)]
    for a, b in zip(stops, stops[1:]): routes[f"{a} > {b}"] = seg(POSES[a]["pos"], POSES[b]["pos"])
    for i in CORNERS:
        a, b = Vector(POSES[f"stop-{i}"]["pos"]), Vector(POSES[f"corner-{i}"]["pos"])
        mid = a.lerp(b, 0.5) + Vector((0, 0.2, 0))
        flat = Vector((b.x - a.x, 0, b.z - a.z)).normalized(); side = Vector((flat.z, 0, -flat.x))
        best = None
        for push in [0.0] + [s * d for d in (0.6, 1.2, 1.8, 2.4, 3.0, 3.6, 4.2, 4.8, 5.4, 6.0) for s in (1, -1)]:
            for lift in (0.0, -0.3, 0.3):
                c = mid + side * push + Vector((0, lift, 0)); hits = route_hits(curve(a, c, b))
                if best is None or len(hits) < len(best[1]): best = (c, hits)
                if not hits: break
            if not best[1]: break
        VIAS[str(i)] = [round(v, 3) for v in best[0]]
        for h in best[1]: PROBLEMS.append(f"CAMARA stop-{i} > corner-{i}: roza {h}")
        if f"enter-{i}" in POSES: routes[f"corner-{i} > enter-{i}"] = seg(b, POSES[f"enter-{i}"]["pos"])[:-6]
    for name, points in routes.items():
        for h in route_hits(points): PROBLEMS.append(f"CAMARA {name}: roza {h}")

before = len(PROBLEMS); check_camera()
print("\n==== RECORRIDO DE CAMARA ====")
print("\n".join(PROBLEMS[before:]) if len(PROBLEMS) > before else "Camara libre.")
print("VIAS", VIAS)
# Extra views for looking at details while designing; they are not part of the app.
DEBUG_POSES = {"arbol": dict(pos=(1.6, 1.6, -1.2), target=(4.0, 1.0, -3.8), fov=55), "jard": dict(pos=(2.0, 1.4, 2.9), target=(4.3, 0.5, 1.55), fov=55), "jard2": dict(pos=(-1.8, 1.4, 1.2), target=(-4.3, 0.4, 0.0), fov=55),
               "foco": dict(pos=(-0.4, 2.2, 4.3), target=(-0.4, 2.35, 3.6), fov=30),
               "sala": dict(pos=(1.4, 1.3, -1.2), target=(2.6, 0.6, -3.6), fov=50),
               "izq": dict(pos=(-1.6, 1.4, 3.6), target=(-4.0, 0.5, 4.6), fov=50)}

def render_views():
    cam_data = bpy.data.cameras.new("cam"); cam = bpy.data.objects.new("cam", cam_data); HELPER_COLL.objects.link(cam)
    scene.camera = cam; cam_data.sensor_fit = "VERTICAL"; cam_data.clip_start = 0.02
    scene.render.resolution_x, scene.render.resolution_y = 1120, 630
    scene.cycles.samples = 48; scene.cycles.use_denoising = True
    scene.view_settings.view_transform = "AgX"; scene.view_settings.exposure = 0.6
    os.makedirs(os.path.join(OUT, "vistas"), exist_ok=True)
    wanted = [a for a in ARGS if a.startswith("solo=")]
    names = wanted[0][5:].split(",") if wanted else list(POSES)
    for name in names:
        pose = POSES.get(name) or DEBUG_POSES[name]
        cam.location = P(*pose["pos"])
        look = Vector(P(*pose["target"])) - cam.location
        cam.rotation_euler = look.to_track_quat("-Z", "Y").to_euler()
        cam_data.angle_y = math.radians(pose["fov"])
        scene.render.filepath = os.path.join(OUT, "vistas", name + ".png")
        bpy.ops.render.render(write_still=True)
        print("VISTA", name)

if DO_VIEWS: render_views()

def dress_signs(folder):
    """The posters and the neon sign the app draws in the browser (scripts/escenario/carteles.mjs)."""
    def image_material(name, path, glow=0.0):
        mat = bpy.data.materials.new(name); mat.use_nodes = True
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        bsdf = nodes["Principled BSDF"]
        tex = nodes.new("ShaderNodeTexImage"); tex.image = bpy.data.images.load(path)
        links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        bsdf.inputs["Roughness"].default_value = 0.8
        if glow:
            links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
            bsdf.inputs["Emission Strength"].default_value = glow
            links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
        return mat
    for ob in bpy.data.objects:
        if ob.name.startswith("poster-") and ob.type == "MESH":
            path = os.path.join(folder, ob.name.split(".")[0] + ".png")
            if os.path.exists(path): ob.data.materials.clear(); ob.data.materials.append(image_material(ob.name, path))
    neon = os.path.join(folder, "neon.png")
    if os.path.exists(neon):  # where Scene.tsx puts it: 1.5 × 0.47 m on the back wall
        w, h = 1.5, 0.47
        grid("neon", (-1.55 - w / 2, 2.55 - h / 2, BACK + 0.03), (1, 0, 0), (0, 1, 0), w, h,
             image_material("neon", neon, glow=6.0), 1.0, (w, h), coll=HELPER_COLL)

def render_stills():
    """Clean stills for the light home (2026-12-05): the whole room, and every station up close in a tall
    frame for its strip. Each close-up keeps the camera of its stop (checked above), aimed at the object
    with a long lens: the object fills most of the strip, the room behind stays readable.
    The frame is wider than any strip (0.6: a strip runs from about 0.35 on a big screen to 0.55 on a
    short one), so it always covers the strip and the app can pan slowly across it. The vertical angle is
    fixed (sensor fit VERTICAL), so a wider frame only adds room at the sides."""
    cam_data = bpy.data.cameras.new("cam-fija"); cam = bpy.data.objects.new("cam-fija", cam_data); HELPER_COLL.objects.link(cam)
    scene.camera = cam; cam_data.sensor_fit = "VERTICAL"; cam_data.clip_start = 0.02
    scene.cycles.samples = 256; scene.cycles.use_denoising = True
    scene.view_settings.view_transform = "AgX"; scene.view_settings.exposure = 0.6
    # The handrail and its balusters only got in the way of the stills (the author, 2026-12-05).
    for ob in bpy.data.objects:
        if ob.name.split(".")[0] in ("pasamanos", "balaustre"): ob.hide_render = True
    W, H_ = 1320, 2200
    # Vertical angle of each close-up, measured on the renders so the object fills about 62 % of the
    # frame's width (a long lens, 70–85 mm on a full frame: the object first, the room still behind it).
    LENS = {1: 37.3, 2: 49.2, 3: 40.1, 4: 28.4, 5: 45.5}
    shots = {"sala": (POSES["home"], (2560, 1440), 0.0, None)}
    for i, (g, items) in STATION.items():
        if i == "ajustes": continue
        lo, hi = group_box(items)
        stop = POSES[f"stop-{i}"]
        shots[f"estacion-{i}"] = (dict(pos=stop["pos"], target=tuple(to_three((lo + hi) / 2)), fov=LENS[i]), (W, H_), -0.07, None)
    signs = [a[9:] for a in ARGS if a.startswith("carteles=")]
    if signs: dress_signs(signs[0])
    wanted = [a for a in ARGS if a.startswith("solo=")]
    names = wanted[0][5:].split(",") if wanted else list(shots)
    os.makedirs(os.path.join(OUT, "fijas"), exist_ok=True)
    for name in names:
        pose, (w, h), shift, corners = shots[name]
        scene.render.resolution_x, scene.render.resolution_y = w, h
        cam_data.shift_y = shift  # the object a little above the middle, clear of the strip's text
        cam.location = P(*pose["pos"])
        look = Vector(P(*pose["target"])) - cam.location
        cam.rotation_euler = look.to_track_quat("-Z", "Y").to_euler()
        cam_data.angle_y = math.radians(pose["fov"])
        scene.render.filepath = os.path.join(OUT, "fijas", name + ".png")
        bpy.ops.render.render(write_still=True)
        print("FIJA", name, "fov %.1f" % pose["fov"])

if "fijas" in ARGS: render_stills()

# ------------------------------------------------------------------ bake and export
LMAX = 4.0  # baked light is stored as sqrt(L / LMAX); the app's shader undoes it

def bake_and_export():
    meshes = [o for o in list(ROOM_COLL.objects) + list(FIRST_COLL.objects) if o.type == "MESH"]
    # The diffuse pass ignores metals, so every surface is baked as if it were matte.
    restore = []
    for mat in bpy.data.materials:
        if not mat.use_nodes: continue
        for node in mat.node_tree.nodes:
            if node.type != "BSDF_PRINCIPLED": continue
            sock = node.inputs["Metallic"]
            links = [(l.from_socket, l.to_socket) for l in sock.links]
            for l in list(sock.links): mat.node_tree.links.remove(l)
            restore.append((mat, sock, sock.default_value, links)); sock.default_value = 0.0
    for ob in meshes:
        attr = ob.data.color_attributes.get("Col") or ob.data.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
        ob.data.color_attributes.active_color = attr; ob.data.color_attributes.render_color_index = list(ob.data.color_attributes).index(attr)
    bake = scene.render.bake
    scene.cycles.bake_type = "DIFFUSE"; bake.use_pass_direct = True; bake.use_pass_indirect = True; bake.use_pass_color = False
    bake.target = "VERTEX_COLORS"; scene.cycles.samples = 96; scene.cycles.max_bounces = 6
    # The bake takes long: it leaves two cores free and runs below normal priority, so the computer stays usable.
    scene.render.threads_mode = "FIXED"; scene.render.threads = max(1, (os.cpu_count() or 4) - 2)
    if sys.platform == "win32":
        import ctypes
        ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(), 0x4000)  # BELOW_NORMAL
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for ob in meshes: ob.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    print("HORNEANDO", len(meshes), "mallas…")
    bpy.ops.object.bake(type="DIFFUSE")
    peak = []
    for ob in meshes:
        attr = ob.data.color_attributes["Col"]; n = len(attr.data)
        buf = np.zeros(n * 4, dtype=np.float32); attr.data.foreach_get("color", buf)
        rgb = buf.reshape(-1, 4)[:, :3]; peak.append(np.percentile(rgb, 99.5))
        enc = np.sqrt(np.clip(rgb / LMAX, 0, 1))
        buf.reshape(-1, 4)[:, :3] = enc; buf.reshape(-1, 4)[:, 3] = 1
        attr.data.foreach_set("color", buf)
    print("LUZ percentil 99.5 por malla: mediana %.2f, max %.2f (LMAX %.1f)" % (np.median(peak), max(peak), LMAX))
    for mat, sock, value, links in restore:
        sock.default_value = value
        for a, b in links: mat.node_tree.links.new(a, b)

    # Relief maps only matter under a moving light, and there is none: the light is already in the
    # vertices. They were half the weight of the textures, so they stay out of the exported files.
    for mat in bpy.data.materials:
        if not mat.use_nodes: continue
        for node in mat.node_tree.nodes:
            if node.type == "BSDF_PRINCIPLED":
                for link in list(node.inputs["Normal"].links): mat.node_tree.links.remove(link)

    # Textures at 1024 px at most: the room is seen from a few metres away.
    for img in bpy.data.images:
        w, h = img.size
        if max(w, h) > 1024:
            k = 1024 / max(w, h); img.scale(max(1, round(w * k)), max(1, round(h * k)))

    def export(coll, name):
        for o in bpy.context.view_layer.objects: o.select_set(False)
        for o in coll.objects: o.select_set(True)
        bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name), export_format="GLB", use_selection=True,
                                  export_image_format="WEBP", export_image_quality=75, export_vertex_color="ACTIVE",
                                  export_all_vertex_colors=False, export_apply=False, export_yup=True, export_lights=False, export_cameras=False)
        print("EXPORTADO", name)
    export(FIRST_COLL, "sotano-inicio-0.glb")
    export(ROOM_COLL, "sotano-cuarto-0.glb")

def write_layout():
    layout = dict(
        room=dict(hx=HX, back=BACK, front=FRONT, h=H),
        stair=dict(a0=STAIR["a0"], step=STAIR["step"], rise=STAIR["rise"], r=STAIR["R"]),
        lmax=LMAX,
        poses={k: dict(pos=[round(c, 4) for c in v["pos"]], target=[round(c, 4) for c in v["target"]], fov=v["fov"]) for k, v in POSES.items()},
        anchors=ANCHORS,
        spots={k: [round(c, 4) for c in v[0]] for k, v in SPOTS.items()},
        posters=POSTERS[0],
        glows=GLOWS,
        vias=VIAS,
    )
    json.dump(layout, open(os.path.join(OUT, "escenario.json"), "w"), indent=1)
    print("ESCENARIO escrito")

if DO_BAKE: bake_and_export()
if DO_BAKE or "datos" in ARGS: write_layout()
