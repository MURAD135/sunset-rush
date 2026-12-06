"""Convert the licensed GT donor and coastal rock scan into compact runtime meshes."""
import base64
import bpy
import json
import math
import struct
import sys
import zlib
from pathlib import Path
from mathutils import Vector

root=Path(__file__).resolve().parents[1]
source=root/'artifacts/v5/gt-coast/import'
target=root/'src/assets'
sys.path.insert(0,str(root/'scripts'))
from scenery_bake import setup_cycles

def open_model(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    setup_cycles(12)
    bpy.ops.import_scene.gltf(filepath=str(path))

def write_meshes(filename,objects,car):
    parts={}
    for obj in objects:
        mesh=obj.data
        mesh.calc_loop_triangles()
        world=obj.matrix_world
        normal_matrix=world.to_3x3().inverted().transposed()
        normals=mesh.corner_normals
        uv=mesh.uv_layers.active.data if mesh.uv_layers.active else None
        for tri in mesh.loop_triangles:
            material=mesh.materials[tri.material_index].name
            if car:
                key=classes.get(material,'trim')
            else:
                key='limestone'
            vertices,indices,lookup=parts.setdefault(key,([],[],{}))
            for vi,li in zip(tri.vertices,tri.loops):
                p=world@mesh.vertices[vi].co
                n=(normal_matrix@normals[li].vector).normalized()
                if car:
                    top=.80+max(0,p.z-.80)*.78 if p.z>.80 else p.z
                    v=(p.x*.94,top+.055,-p.y-.086)
                    n=Vector((n.x/.94,n.z/(.78 if p.z>.80 else 1),-n.y)).normalized()
                    tex=(0,0)
                else:
                    v=(p.x,p.z,-p.y)
                    n=(n.x,n.z,-n.y)
                    tex=uv[li].uv
                record=struct.pack('<3h3b2H',*[round(a*5000) for a in v],
                    *[round(max(-1,min(1,a))*127) for a in n],*[round(max(0,min(1,a))*65535) for a in tex])
                if record not in lookup:
                    lookup[record]=len(vertices)
                    vertices.append(record)
                indices.append(lookup[record])
    data={}
    for key,(vertices,indices,_) in parts.items():
        idx_size=2 if len(vertices)<65536 else 4
        ib=struct.pack('<'+str(len(indices))+('H' if idx_size==2 else 'I'),*indices)
        raw=b''.join(vertices)+ib
        data[key]=[len(vertices),idx_size,base64.b64encode(zlib.compress(raw,9)).decode()]
    (target/filename).write_text(json.dumps(data,separators=(',',':')))
    print(filename,sum(len(p[1])//3 for p in parts.values()),'triangles')

classes={'Paint 1 Carmine':'paint','Paint 2 Carmine':'graphite','Glass':'glass','Interior 3 Carmine':'leather',
         'Interior 1':'liner','Interior 2':'leatherDark','Hardware':'alloy','Mirror':'mirror','Headlight':'led',
         'Brakelight':'tail','Signallight':'amber','Mechanical':'mechanical','Dashboard':'dash'}

def bake_contact():
    # The underside and tires occlude this UV plane. Leave the photographic daylight in the runtime scene.
    bpy.ops.mesh.primitive_plane_add(size=2,location=(0,-.086,-.115))
    plane=bpy.context.object
    plane.scale=(1.68,2.98,1)
    mat=bpy.data.materials.new('Contact catch')
    mat.use_nodes=True
    plane.data.materials.append(mat)
    nodes=mat.node_tree.nodes
    ao=nodes.new('ShaderNodeAmbientOcclusion')
    ao.inputs['Distance'].default_value=1.15
    ao.samples=24
    emit=nodes.new('ShaderNodeEmission')
    mat.node_tree.links.new(ao.outputs['AO'],emit.inputs['Color'])
    mat.node_tree.links.new(emit.outputs[0],nodes.get('Material Output').inputs['Surface'])
    img=bpy.data.images.new('Ground contact',width=384,height=384,alpha=False)
    img.colorspace_settings.name='Non-Color'
    dest=nodes.new('ShaderNodeTexImage')
    dest.image=img
    nodes.active=dest
    bpy.context.scene.render.bake.target='IMAGE_TEXTURES'
    bpy.ops.object.bake(type='EMIT')
    import numpy as np
    rgba=np.empty(384*384*4,dtype=np.float32)
    img.pixels.foreach_get(rgba)
    rgba=rgba.reshape(384,384,4)
    if np.ptp(rgba[:,:,0])<.25:raise RuntimeError('Contact bake has insufficient range')
    rgba[:,:,:3]=1-rgba[:,:,:3]
    img.pixels.foreach_set(rgba.ravel())
    img.file_format='PNG'
    img.filepath_raw=str(target/'gt-contact.png')
    img.save()
    plane.hide_render=True

open_model(source/'concept.glb')
wheel_parts={child for wheel in bpy.context.scene.objects if wheel.name.startswith('Wheel') for child in wheel.children_recursive}
body=[o for o in bpy.context.scene.objects if o.type=='MESH' and not (
    o.name.startswith(('Wheel','Axles','License Plate','InteriorSteeringEmblem')) or
    o in wheel_parts)]
write_meshes('gt-coachwork.json',body,True)
bake_contact()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(source.parent/'GT-study.blend'))

open_model(source/'coast.gltf')
rock=next(o for o in bpy.context.scene.objects if o.type=='MESH')
mod=rock.modifiers.new('Roadside silhouette','DECIMATE')
mod.ratio=min(1,7500/len(rock.data.polygons))
bpy.context.view_layer.objects.active=rock
bpy.ops.object.modifier_apply(modifier=mod.name)
write_meshes('coast-ledge.json',[rock],False)
bpy.ops.wm.save_as_mainfile(filepath=str(source.parent/'Golden-Coast-ledge.blend'))
