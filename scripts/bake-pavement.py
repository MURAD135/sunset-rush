"""Bake a tileable tangent-space pavement normal in Cycles on a CUDA/OptiX device."""
import bpy
import math
from pathlib import Path

root=Path(__file__).resolve().parents[1]
scene=bpy.context.scene
scene.render.engine='CYCLES'
prefs=bpy.context.preferences.addons['cycles'].preferences
for backend in ('OPTIX','CUDA'):
    try:
        prefs.compute_device_type=backend
        prefs.refresh_devices()
    except TypeError:
        continue
    devices=[d for d in prefs.devices if d.type==backend]
    if devices:break
else:raise RuntimeError('No supported GPU for the requested bake')
for device in prefs.devices:device.use=device.type==backend
scene.cycles.device='GPU';scene.cycles.samples=4
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.mesh.primitive_plane_add(size=4)
plane=bpy.context.object
material=bpy.data.materials.new('Weathered road aggregate');material.use_nodes=True
plane.data.materials.append(material)
nodes=material.node_tree.nodes;link=material.node_tree.links.new
uv=nodes.new('ShaderNodeTexCoord').outputs['UV']
angles=nodes.new('ShaderNodeVectorMath');angles.operation='SCALE';angles.inputs['Scale'].default_value=2*math.pi
link(uv,angles.inputs[0])
axes=nodes.new('ShaderNodeSeparateXYZ');link(angles.outputs['Vector'],axes.inputs[0])
def trig(operation,axis):
    f=nodes.new('ShaderNodeMath');f.operation=operation;link(axes.outputs[axis],f.inputs[0]);return f.outputs[0]
# Two circular coordinates in 4D ensure the same normal on opposite UV edges.
torus=nodes.new('ShaderNodeCombineXYZ')
for i,socket in enumerate([trig('SINE','X'),trig('COSINE','X'),trig('SINE','Y')]):
    link(socket,torus.inputs[i])
noise=nodes.new('ShaderNodeTexNoise');noise.noise_dimensions='4D'
link(torus.outputs[0],noise.inputs['Vector']);link(trig('COSINE','Y'),noise.inputs['W'])
noise.inputs['Scale'].default_value=31;noise.inputs['Detail'].default_value=2.4
bump=nodes.new('ShaderNodeBump');bump.inputs['Distance'].default_value=.008;bump.inputs['Strength'].default_value=.46
link(noise.outputs['Fac'],bump.inputs['Height']);link(bump.outputs['Normal'],nodes.get('Principled BSDF').inputs['Normal'])
image=bpy.data.images.new('Pavement micro-normal',width=1024,height=1024,alpha=False)
image.colorspace_settings.name='Non-Color'
target=nodes.new('ShaderNodeTexImage');target.image=image;nodes.active=target
bpy.ops.object.bake(type='NORMAL',normal_space='TANGENT')
pixels=image.pixels
samples=[pixels[4*(i*1023//1024*1024+i*73%1024)] for i in range(1,1024)]
if max(samples)-min(samples)<.04:raise RuntimeError('Baked surface has no measurable relief')
image.filepath_raw=str(root/'src/assets/pavement-normal.jpg');image.file_format='JPEG';image.save()
print('Verified 1024px non-flat tangent normal using',backend)
