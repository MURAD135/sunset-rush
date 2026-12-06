# Run in Blender with verified CC0 inputs under artifacts/dynamic.
import bpy, sys
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parents[1]
src=root/'artifacts/dynamic'
out=root/'src/assets'
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.render.engine='CYCLES'
prefs=bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type='OPTIX'
prefs.get_devices()
for d in prefs.devices: d.use=d.type=='OPTIX'
assert any(d.use for d in prefs.devices)
s.cycles.device='GPU'
s.cycles.samples=24
s.cycles.use_denoising=True
s.render.resolution_x=s.render.resolution_y=768
s.render.resolution_percentage=100
s.render.film_transparent=True
sky=bpy.data.images.load(str(src/'clouds.hdr'))
s.render.image_settings.file_format='JPEG'
s.render.image_settings.quality=90
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.view_settings.exposure=-1
if '--bush-only' not in sys.argv:
    sky.save_render(str(out/'coastal-clouds.jpg'),scene=s)
s.view_settings.exposure=0
s.world=bpy.data.worlds.new('Coast')
s.world.use_nodes=True
tree=s.world.node_tree
env=tree.nodes.new('ShaderNodeTexEnvironment')
env.image=sky
tree.links.new(env.outputs[0],tree.nodes.get('Background').inputs[0])
for asset in ['shrub','island_tree_01','wild_rooibos_bush']:
    if '--bush-only' in sys.argv and asset!='wild_rooibos_bush': continue
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    bpy.ops.import_scene.gltf(filepath=str(src/(asset+'.gltf')))
    if asset=='wild_rooibos_bush':
        # Isolate the broadest of the five scans and light its camera-facing side.
        meshes=[o for o in s.objects if o.type=='MESH']
        hero=max(meshes,key=lambda o:o.dimensions.x)
        for o in meshes: o.hide_render=o!=hero
        bpy.ops.object.light_add(type='SUN',rotation=(.95,-.46,-.3))
        bpy.context.object.data.energy=4
        s.view_settings.exposure=1.35
    verts=[o.matrix_world@Vector(v) for o in s.objects if o.type=='MESH' and not o.hide_render for v in o.bound_box]
    lo,hi=[Vector([f(p[i] for p in verts) for i in range(3)]) for f in [min,max]]
    center=(hi+lo)/2
    bpy.ops.object.camera_add(location=center+Vector((0,-40,2)))
    cam=s.camera=bpy.context.object
    cam.data.type='ORTHO'
    cam.data.ortho_scale=max(hi-lo)*1.07
    cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler()
    s.render.image_settings.file_format='WEBP'
    s.render.image_settings.color_mode='RGBA'
    if asset=='shrub': s.render.image_settings.file_format='PNG'
    s.render.filepath=str(out/('sea-shrub.png' if asset=='shrub' else asset+'.webp'))
    bpy.ops.render.render(write_still=True)
