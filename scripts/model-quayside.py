"""Build the waterfront market and bake its corner occlusion in Blender Cycles."""
import bpy, math, struct, base64, json
from pathlib import Path
from mathutils import Vector

root=Path(__file__).resolve().parents[1]
out=root/'artifacts/v5/blender'
out.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
points=[];faces=[];slots=[]
palette=['ba8156','edcb99','915a40','463b38','507777','ebe0bc','34594f','9a5540','413a36','b89a71']
def solid(vertices,polys,mat):
    k=len(points);points.extend(vertices)
    for p in polys:faces.append([k+i for i in p]);slots.append(mat)
def section(profile,z,depth,mat):
    n=len(profile)
    solid([(x,y,z+d) for d in (0,depth) for x,y in profile],
          [tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],mat)
def slab(x,y,z,w,h,d,m):
    section([(x-w/2,y),(x+w/2,y),(x+w/2,y+h),(x-w/2,y+h)],z,d,m)
def arc(x,y,r,thickness,z,depth,mat,steps=15):
    for i in range(steps):
        a,b=(i+.025)*math.pi/steps,(i+.975)*math.pi/steps
        section([(x+rr*math.cos(t),y+rr*math.sin(t)) for rr,t in [(r,a),(r+thickness,a),(r+thickness,b),(r,b)]],z,depth,mat if i%4 else 5)
def opening(x,y,r,z,m):
    section([(x-r,y-1.6),(x+r,y-1.6)]+[(x+r*math.cos(i*math.pi/16),y+r*math.sin(i*math.pi/16)) for i in range(17)],z,.09,m)
    slab(x,y-1.58,z-.04,.09,r+1.56,.15,3);slab(x,y-.02,z-.05,r*1.93,.085,.14,3)
def roof(x,y,w,z,d,rise):
    section([(x-w/2,y),(x+w/2,y),(x,y+rise)],z,d,7)
    for j in range(1,10):
        dx=j*w/20
        for side in (-1,1):slab(x+side*dx,y+rise*(1-2*dx/w),z,.11,.08,d,2)
def pier(x,z):
    for y,w,h,m in [(0,1.04,.28,2),(.28,.85,.22,1),(.5,.68,2.78,1),(3.28,.86,.17,5),(3.45,1,.20,1)]:
        slab(x,y,z,w,h,.75,m)
slab(0,-.24,-4.5,25.8,.28,10,2)
slab(0,.04,-2.6,24.4,7.75,7.6,0)
for z in [-4.25,4.92]:
    for i in range(7):pier(-12+i*4,z)
    for i in range(6):
        x=-10+i*4
        arc(x,3.56,1.63,.37,z,.7,1)
        # Spandrel fills the space over each semicircle but leaves the passage open.
        for j in range(12):
            a,b=j*math.pi/12,(j+1)*math.pi/12
            xa,xb=x+2*math.cos(a),x+2*math.cos(b)
            section([(xb,3.56+2*math.sin(b)),(xa,3.56+2*math.sin(a)),(xa,5.64),(xb,5.64)],z,.7,0)
        opening(x,2.55,1.20,-2.73 if z<0 else 5.02,4)
        for offset in (-.86,.86):
            opening(x+offset,6.85,.56,z-.02,4)
            arc(x+offset,6.85,.56,.13,z-.13,.22,1,9)
    for y,h,m in [(5.6,.20,1),(5.81,.12,2),(7.65,.24,1),(7.91,.14,5)]:
        slab(0,y,z-.16,25,h,1,m)
roof(0,8.02,25.6,-4.68,10.45,2.2)
# Carved stone surrounds on the short elevations, plus louvred timber shutters.
def end_bay(x,z,y):
    k=len(points)
    opening(0,y,.84,-.13,4);arc(0,y,.84,.22,-.23,.3,1)
    for side in [-1,1]:
        slab(side*1.10,y-1.6,-.21,.44,1.7,.21,6)
        for j in range(6):slab(side*1.10,y-1.5+j*.24,-.24,.40,.065,.08,3)
    slab(0,y-1.65,-.23,2.67,.17,.32,1)
    for i in range(k,len(points)):
        u,v,w=points[i];points[i]=(x-math.copysign(1,x)*w,v,z+u)
for side in (-1,1):
    for z in (-1.23,2.32):
        for h in (2.64,6.20):end_bay(side*12.21,z,h)
for y,m in [(5.6,1),(7.77,5)]:slab(0,y,-2.76,24.8,.18,8.05,m)
# Hand-shaped cypress crowns in masonry planters, kept clear of the arcade.
for j,x in enumerate((-10.1,-4.1,3.9,10.0)):
    z=-5.92
    slab(x,0,z-.54,1.20,.59,1.08,2);slab(x,.55,z-.59,1.32,.12,1.20,1)
    slab(x,.62,z-.08,.15,1.2,.16,3)
    verts=[];polys=[];h=3.1+.55*math.sin(x)
    for row in range(13):
        u=row/12
        for k in range(14):
            a=math.tau*k/14
            r=(.02+.64*math.sin(math.pi*u)**.64)*(1-.38*u)*(1+.15*math.sin(k*4+row*2.6+j))
            verts.append((x+math.cos(a)*r,1+u*h,z+math.sin(a)*r))
            if row:
                n=row*14+k;b=row*14+(k+1)%14;polys.append((n,b,b-14,n-14))
    solid(verts,polys,6)
tower_face=len(faces)
# A four-sided campanile rises through the end of the arcade.
x=8.6
slab(x,6.4,-2.4,4.25,8.2,4.8,1)
for y,w,h in [(9.1,4.58,.27),(11.8,4.57,.27),(14.5,4.85,.32)]:
    slab(x,y,-w/2,w,h,w,2)
for z in [-2.46,2.42]:
    opening(x,13.49,1.1,z,3);arc(x,13.49,1.1,.21,z-.11,.25,1)
    clock=[(x+.93*math.cos(i*math.tau/36),10.55+.93*math.sin(i*math.tau/36)) for i in range(36)]
    section(clock,z-.035,.12,5)
    for i in range(12):
        a=i*math.tau/12;slab(x+.74*math.cos(a),10.50+.74*math.sin(a),z-.08,.068,.14,.20,3)
    section([(x-.05,10.51),(x+.055,10.56),(x+.55,10.93)],z-.10,.23,3)
    slab(x,10.53,z-.12,.071,.62,.25,3)
solid([(x-2.6,14.82,-2.6),(x+2.6,14.82,-2.6),(x+2.6,14.82,2.6),(x-2.6,14.82,2.6),(x,18,0)],
      [(0,1,4),(1,2,4),(2,3,4),(3,0,4)],6)
mesh=bpy.data.meshes.new('Quayside arcade');mesh.from_pydata([(x,-z,y) for x,y,z in points],[],faces);mesh.update()
obj=bpy.data.objects.new('Port Exchange',mesh);bpy.context.collection.objects.link(obj)
bpy.context.view_layer.objects.active=obj;obj.select_set(True)
for c in palette:
    mat=bpy.data.materials.new(c);rgb=tuple((int(c[i:i+2],16)/255)**2.2 for i in (0,2,4))
    mat.diffuse_color=(*rgb,1);mesh.materials.append(mat)
for poly,slot in zip(mesh.polygons,slots):poly.material_index=slot
ao=mesh.color_attributes.new(name='Baked occlusion',type='FLOAT_COLOR',domain='CORNER')
mesh.color_attributes.active_color=ao
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=16
prefs=bpy.context.preferences.addons['cycles'].preferences;prefs.compute_device_type='OPTIX';prefs.refresh_devices()
if not any(d.type=='OPTIX' for d in prefs.devices):raise RuntimeError('OptiX unavailable')
for device in prefs.devices:device.use=device.type=='OPTIX'
scene.cycles.device='GPU';scene.render.bake.target='VERTEX_COLORS'
bpy.ops.object.bake(type='AO')
mesh.calc_loop_triangles()
packed=[];indices=[];lookup={}
for tri in mesh.loop_triangles:
    rgb=mesh.materials[tri.material_index].diffuse_color
    for vi,li in zip(tri.vertices,tri.loops):
        shade=.58+.42*max(0,min(1,ao.data[li].color[0]))
        key=(*[round(v*512) for v in points[vi]],*[round(255*(v*shade)**(1/2.2)) for v in rgb[:3]])
        if key not in lookup:lookup[key]=len(packed);packed.append(struct.pack('<hhhBBB',*key))
        indices.append(lookup[key])
enc=lambda b:base64.b64encode(b).decode()
base_indices=sum(3 for tri in mesh.loop_triangles if tri.polygon_index<tower_face)
(root/'src/assets/quayside.json').write_text(json.dumps([enc(b''.join(packed)),enc(struct.pack('<'+'H'*len(indices),*indices)),base_indices],separators=(',',':')))
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'port-exchange.blend'))
print('OptiX baked Port Exchange',len(indices)//3,'triangles')
