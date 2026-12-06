import bpy, sys, bmesh, mathutils, json
a=sys.argv[sys.argv.index('--')+1:]; src=a[0]; dst=a[1]; axis=a[2]; meters=float(a[3]); name=a[4]; pend=len(a)>5 and a[5]=='pend'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
o=[o for o in bpy.context.scene.objects if o.type=='MESH'][0]
for x in bpy.context.scene.objects:
    if x.type!='MESH': bpy.data.objects.remove(x)
bpy.context.view_layer.objects.active=o; o.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
o.name=name; o.data.name=name
p_obj=None
if pend:
    def yplate(z): return -0.178 + 0.165*z
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT')
    bm=bmesh.from_edit_mesh(o.data)
    for fc in bm.faces:
        c=fc.calc_center_median()
        if (-0.10<c.x<0.05) and (-0.33<c.z<0.60) and (c.y < yplate(c.z)-0.012): fc.select_set(True)
    bmesh.update_edit_mesh(o.data); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
    p_obj=[x for x in bpy.context.scene.objects if x!=o][0]; p_obj.name='pendulo'; p_obj.data.name='pendulo'
# escala real
vs=[v.co for ob in bpy.context.scene.objects for v in ob.data.vertices]
mn=mathutils.Vector([min(v[i] for v in vs) for i in range(3)]); mx=mathutils.Vector([max(v[i] for v in vs) for i in range(3)])
k=meters/(mx-mn)['xyz'.index(axis)]
off=mathutils.Vector(((mn.x+mx.x)/2,(mn.y+mx.y)/2,mn.z))
M=mathutils.Matrix.Diagonal((k,k,k,1)) @ mathutils.Matrix.Translation(-off)
for ob in bpy.context.scene.objects: ob.data.transform(M)
info={'name':name,'size_m':[round(x,3) for x in (mx-mn)*k]}
if p_obj:
    # pivote del pendulo: extremo inferior de la varilla, en su eje
    pv=[v.co for v in p_obj.data.vertices]; zmin=min(v.z for v in pv)
    low=[v for v in pv if v.z<zmin+0.01*k]
    piv=mathutils.Vector((sum(v.x for v in low)/len(low), sum(v.y for v in low)/len(low), zmin))
    p_obj.data.transform(mathutils.Matrix.Translation(-piv)); p_obj.location=piv
    p_obj.parent=o
    top=max(v.co.z for v in p_obj.data.vertices); ytop=[v.co.y for v in p_obj.data.vertices if v.co.z>top-0.01*k]
    # eje de giro: perpendicular a la varilla y al eje X (la varilla esta inclinada como la placa)
    rod=mathutils.Vector((0, sum(ytop)/len(ytop), top)).normalized()
    axis_v=mathutils.Vector((1,0,0)).cross(rod).normalized()
    p_obj['pivot_axis_blender']=list(axis_v)
    info['pivot']=[round(x,4) for x in piv]; info['rod_dir']=[round(x,3) for x in rod]
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_image_format='AUTO', export_extras=True, export_yup=True)
print('STAGE1', json.dumps(info))
