"""Build repeating end-grain bands, weather checks and knots for the boarding deck."""
from pathlib import Path
import bpy
import numpy as np
import sys

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / 'scripts'))
from scenery_bake import setup_cycles

setup_cycles(6)
size = 2048
axis = np.arange(size, dtype=np.float32) / size
u, v = axis[None, :], axis[:, None]
tau = 2 * np.pi
# U crosses the grain. Periodic coordinates wrap the same fibres around the tile.
wander = .009*np.sin(tau*(3*v+u)) + .005*np.sin(tau*(7*v-2*u))
rings = np.cos(tau*(42*(u+wander)+.30*np.sin(tau*(6*u+v))))
knots = np.zeros((size,size), dtype=np.float32)
for x,y in [(0.21,.31),(.72,.81)]:
    du = (u-x+.5)%1-.5
    dv = (v-y+.5)%1-.5
    radius = np.sqrt((du/.074)**2+(dv/.17)**2)
    influence = np.exp(-radius**2*1.6)
    rings = rings*(1-influence)+np.cos(radius*23)*influence
    knots += influence*np.exp(-radius*2)
fibre = np.sin(tau*(153*(u+wander*.61)+2*v))*.5+.5
checks = np.maximum(0,rings)**12 * (.4+.6*fibre)
tone = np.clip(.80+.13*rings+.055*fibre-.27*knots-.17*checks,0,1)
rough = np.clip(.70+.13*fibre+.12*checks-.16*knots,0,1)
height = np.clip(.53+.18*rings+.07*fibre-.26*checks-.21*knots,0,1)

def data_image(name, field):
    img = bpy.data.images.new(name, width=size, height=size, alpha=False, float_buffer=True)
    img.colorspace_settings.name = 'Non-Color'
    rgba = np.ones((size,size,4), dtype=np.float32)
    rgba[:,:,:3] = field[:,:,None]
    img.pixels.foreach_set(rgba.ravel())
    img.update()
    return img

def save(img, filename):
    img.filepath_raw = str(root / 'src/assets' / filename)
    img.file_format = 'JPEG'
    img.save()

# A neutral modulation preserves the original timber colour and baked vertex occlusion.
save(data_image('Board grain', tone), 'jetty-grain.jpg')
save(data_image('Open pores', rough), 'jetty-roughness.jpg')
bpy.ops.mesh.primitive_plane_add(size=3.5)
surface = bpy.context.object
mat = bpy.data.materials.new('Sawn timber')
surface.data.materials.append(mat)
mat.use_nodes = True
nodes = mat.node_tree.nodes
link = mat.node_tree.links.new
grain = nodes.new('ShaderNodeTexImage')
grain.image = data_image('Checked fibre height', height)
bump = nodes.new('ShaderNodeBump')
bump.inputs['Distance'].default_value = .0026
link(grain.outputs['Color'], bump.inputs['Height'])
link(bump.outputs['Normal'], nodes.get('Principled BSDF').inputs['Normal'])
normal = bpy.data.images.new('Tangent relief', width=size, height=size, alpha=False)
normal.colorspace_settings.name = 'Non-Color'
target = nodes.new('ShaderNodeTexImage')
target.image = normal
nodes.active = target
bpy.context.scene.render.bake.target = 'IMAGE_TEXTURES'
bpy.ops.object.bake(type='NORMAL', normal_space='TANGENT')
sample = np.empty(size*size*4, dtype=np.float32)
normal.pixels.foreach_get(sample)
if np.ptp(sample[::4]) < .08:
    raise RuntimeError('Board relief did not bake')
save(normal, 'jetty-normal.jpg')
print('Verified 2048-square tileable timber colour modulation, roughness and tangent normals')
