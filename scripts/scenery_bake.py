"""Cycles corner occlusion and quantized triangle export for original scenery."""
import base64, bpy, struct

def setup_cycles(samples=12):
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.samples=samples
    prefs=bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type='OPTIX'
    prefs.refresh_devices()
    if not any(d.type=='OPTIX' for d in prefs.devices):raise RuntimeError('OptiX unavailable')
    for device in prefs.devices:device.use=device.type=='OPTIX'
    scene.cycles.device='GPU'
    scene.render.bake.target='VERTEX_COLORS'

def bake_mesh(name,offset,points,faces,slots,palette,timber_slots=()):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([(x,-z,y) for x,y,z in points],[],faces);mesh.update()
    obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj)
    obj.location.x=offset
    bpy.ops.object.select_all(action='DESELECT');obj.select_set(True);bpy.context.view_layer.objects.active=obj
    for hexcolor in palette:
        mat=bpy.data.materials.get(hexcolor) or bpy.data.materials.new(hexcolor)
        mat.diffuse_color=(*[(int(hexcolor[k:k+2],16)/255)**2.2 for k in (0,2,4)],1)
        mesh.materials.append(mat)
    for poly,slot in zip(mesh.polygons,slots):poly.material_index=slot
    ao=mesh.color_attributes.new(name='Occlusion',type='FLOAT_COLOR',domain='CORNER')
    mesh.color_attributes.active_color=ao
    bpy.ops.object.bake(type='AO')
    mesh.calc_loop_triangles()
    lookup={};verts=[];indices=[]
    triangles=sorted(mesh.loop_triangles,key=lambda tri: tri.material_index in timber_slots) if timber_slots else mesh.loop_triangles
    timber_start=None
    for tri in triangles:
        if timber_start is None and tri.material_index in timber_slots:timber_start=len(indices)
        rgb=mesh.materials[tri.material_index].diffuse_color
        for vi,li in zip(tri.vertices,tri.loops):
            light=.47+.53*min(1,max(0,ao.data[li].color[0]))
            k=(*[round(v*512) for v in points[vi]],*[round(255*(v*light)**(1/2.2)) for v in rgb[:3]])
            if k not in lookup:lookup[k]=len(verts);verts.append(struct.pack('<hhhBBB',*k))
            indices.append(lookup[k])
    enc=lambda b:base64.b64encode(b).decode()
    packed=[enc(b''.join(verts)),enc(struct.pack('<'+'H'*len(indices),*indices))]
    if timber_start is not None:packed.append(timber_start)
    print(name,len(indices)//3,'triangles')
    return packed

