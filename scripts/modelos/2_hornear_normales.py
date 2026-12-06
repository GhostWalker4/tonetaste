import bpy, sys, os
a=sys.argv[sys.argv.index('--')+1:]; hi=a[0]; lo=a[1]; out=a[2]; res=int(a[3])
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
bpy.ops.import_scene.gltf(filepath=hi); H=[o for o in sc.objects if o.type=='MESH']
for o in H: o.name='HI_'+o.name
bpy.ops.import_scene.gltf(filepath=lo); L=[o for o in sc.objects if o.type=='MESH' and not o.name.startswith('HI_')]
sc.render.engine='CYCLES'; sc.cycles.samples=4
try:
    prefs=bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX','CUDA','HIP','ONEAPI'):
        try:
            prefs.compute_device_type=t; prefs.get_devices()
            if any(d.type==t for d in prefs.devices):
                for d in prefs.devices: d.use = (d.type==t)
                sc.cycles.device='GPU'; print('DEVICE',t); break
        except Exception: pass
except Exception as e: print('NOGPU',e)
img=bpy.data.images.new('baked_normal', res, res, alpha=False, float_buffer=False); img.colorspace_settings.name='Non-Color'
size=max(max(o.dimensions) for o in H)
done=set()
for i,lo_o in enumerate(L):
    mat=lo_o.active_material; nt=mat.node_tree
    if mat.name not in done:
        n=nt.nodes.new('ShaderNodeTexImage'); n.image=img; done.add(mat.name)
    nt.nodes.active=[nd for nd in nt.nodes if nd.type=='TEX_IMAGE' and nd.image==img][0]
    sc.render.bake.use_clear = (i==0)
    bpy.ops.object.select_all(action='DESELECT')
    # emparejar por nombre (pendulo con pendulo)
    base=lo_o.name.split('.')[0]
    src=[h for h in H if h.name[3:].split('.')[0]==base] or H
    for h in src: h.select_set(True)
    lo_o.select_set(True); bpy.context.view_layer.objects.active=lo_o
    bpy.ops.object.bake(type='NORMAL', use_selected_to_active=True, cage_extrusion=size*0.004, max_ray_distance=size*0.012, margin=8, normal_space='TANGENT')
# reemplazar el mapa de normales del material bajo
fixed=set()
for lo_o in L:
    if lo_o.active_material.name in fixed: continue
    fixed.add(lo_o.active_material.name)
    nt=lo_o.active_material.node_tree
    for nd in nt.nodes:
        if nd.type=='NORMAL_MAP':
            ln=nd.inputs['Color'].links
            tex=ln[0].from_node if ln else None
            if tex: tex.image=img
            else:
                t=nt.nodes.new('ShaderNodeTexImage'); t.image=img; nt.links.new(t.outputs['Color'], nd.inputs['Color'])
    nm=[nd for nd in nt.nodes if nd.type=='NORMAL_MAP']
    if not nm:
        bsdf=[nd for nd in nt.nodes if nd.type=='BSDF_PRINCIPLED'][0]
        m=nt.nodes.new('ShaderNodeNormalMap'); t=nt.nodes.new('ShaderNodeTexImage'); t.image=img
        nt.links.new(t.outputs['Color'], m.inputs['Color']); nt.links.new(m.outputs['Normal'], bsdf.inputs['Normal'])
    # quitar nodos de bake sueltos
    for nd in list(nt.nodes):
        if nd.type=='TEX_IMAGE' and nd.image==img and not nd.outputs['Color'].links: nt.nodes.remove(nd)
img.filepath_raw=os.path.splitext(out)[0]+'_normal.png'; img.file_format='PNG'; img.save()
for h in H: bpy.data.objects.remove(h)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='AUTO', export_extras=True)
print('BAKE_OK', out)
