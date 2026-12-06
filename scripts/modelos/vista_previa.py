import bpy, sys, math, mathutils
argv = sys.argv[sys.argv.index('--')+1:]
outdir = argv[0]; files = argv[1:]
def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
for f in files:
    clear()
    sc = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=f)
    objs = [o for o in sc.objects if o.type=='MESH']
    pts = [o.matrix_world @ mathutils.Vector(c) for o in objs for c in o.bound_box]
    mn = mathutils.Vector((min(p.x for p in pts),min(p.y for p in pts),min(p.z for p in pts)))
    mx = mathutils.Vector((max(p.x for p in pts),max(p.y for p in pts),max(p.z for p in pts)))
    ctr = (mn+mx)/2; size = (mx-mn).length
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.lens = 50
    d = mathutils.Vector((0.75,-1.6,0.7)).normalized()*size*1.55
    cam.location = ctr + d
    cam.rotation_euler = (ctr-cam.location).to_track_quat('-Z','Y').to_euler()
    for rot,en in [((math.radians(50),0,math.radians(30)),3.0),((math.radians(70),0,math.radians(-120)),1.2)]:
        l = bpy.data.objects.new('sun', bpy.data.lights.new('sun','SUN')); l.data.energy=en; l.rotation_euler=rot; sc.collection.objects.link(l)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value=(0.35,0.33,0.3,1); w.node_tree.nodes['Background'].inputs[1].default_value=0.8
    sc.render.engine = 'BLENDER_EEVEE'
    sc.render.resolution_x = sc.render.resolution_y = 640
    sc.view_settings.view_transform = 'Standard'
    import os
    sc.render.filepath = os.path.join(outdir, os.path.splitext(os.path.basename(f))[0].replace(' ','_')+'.png')
    bpy.ops.render.render(write_still=True)
    print('RENDER_OK', f, [round(v,2) for v in (mx-mn)])
