"""OptiX cavity and roughness bake for aggregate and weathered metal finishes."""
import bpy, math
import numpy as np
from pathlib import Path
root=Path(__file__).resolve().parents[1]
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=12
prefs=bpy.context.preferences.addons['cycles'].preferences;prefs.compute_device_type='OPTIX';prefs.refresh_devices()
if not any(d.type=='OPTIX' for d in prefs.devices):raise RuntimeError('OptiX unavailable')
for dev in prefs.devices:dev.use=dev.type=='OPTIX'
scene.cycles.device='GPU'
n=192
bpy.ops.mesh.primitive_grid_add(x_subdivisions=n,y_subdivisions=n,size=2,calc_uvs=True)
plane=bpy.context.object
for v in plane.data.vertices:
    x,y=v.co.x*math.pi,v.co.y*math.pi
    groove=math.cos(31*x+math.sin(7*y)+.6*math.cos(5*x+4*y))
    v.co.z=.012*math.sin(22*x+7*y)*math.cos(19*y-4*x)-.019*max(0,groove)**8
mat=bpy.data.materials.new('Cast aggregate');mat.use_nodes=True;plane.data.materials.append(mat)
nodes=mat.node_tree.nodes;link=mat.node_tree.links.new
noise=nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=47
link(nodes.new('ShaderNodeTexCoord').outputs['UV'],noise.inputs[0])
link(noise.outputs['Fac'],nodes.get('Principled BSDF').inputs['Roughness'])
image=bpy.data.images.new('Data bake',width=512,height=512,alpha=False,float_buffer=True)
image.colorspace_settings.name='Non-Color'
target=nodes.new('ShaderNodeTexImage');target.image=image;nodes.active=target
def bake(kind):
    bpy.ops.object.bake(type=kind);pixels=np.empty(512*512*4,dtype=np.float32);image.pixels.foreach_get(pixels)
    return pixels.reshape((-1,4))[:,0].copy()
ao=bake('AO');rough=bake('ROUGHNESS')
if np.ptp(ao)<.03 or np.ptp(rough)<.06:raise RuntimeError('Bake has insufficient variation')
rgba=np.ones((len(ao),4),dtype=np.float32)
rgba[:,0]=ao;rgba[:,1]=.47+.47*rough;rgba[:,2]=np.clip((rough-.43)*3.0,0,1)
image.pixels.foreach_set(rgba.ravel());image.update()
image.filepath_raw=str(root/'src/assets/surface-orm.png');image.file_format='PNG';image.save()
print('OptiX baked AO and roughness. AO range',ao.min(),ao.max())

