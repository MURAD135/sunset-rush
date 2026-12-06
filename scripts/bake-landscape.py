"""Author the ridge pine, stratified limestone bluff and railway workshop; bake corner AO in Cycles."""
import bpy, json, math, random, sys
from pathlib import Path
from mathutils import Vector

root=Path(__file__).resolve().parents[1]
out=root/'artifacts/v5/blender'
out.mkdir(parents=True,exist_ok=True)
sys.path.insert(0,str(Path(__file__).resolve().parent))
from scenery_bake import setup_cycles, bake_mesh
setup_cycles()
rng=random.Random(341)
assets={}
palette=['77634c','38583e','526c44','657a4c','a8997d','897f6a','c2b496','aa7254','d7c6a9','40545b','62808b','734535','bed2ce']
def finish(name,offset):
    assets[name]=bake_mesh(name,offset,points,faces,slots,palette)
    points.clear();faces.clear();slots.clear()
points=[];faces=[];slots=[]
def surface(rings,mat):
    n=len(rings[0]);base=len(points)
    for ring in rings:points.extend(ring)
    for j in range(len(rings)-1):
        for i in range(n):
            a=base+j*n+i;b=base+j*n+(i+1)%n
            faces.append((a,a+n,b+n,b));slots.append(mat if isinstance(mat,int) else mat(j,i))
    faces.extend([tuple(range(base,base+n)),tuple(range(base+(len(rings)-1)*n,base+len(rings)*n))[::-1]])
    slots.extend([mat if isinstance(mat,int) else mat(0,0)]*2)
def limb(a,b,r,s):
    a,b=Vector(a),Vector(b);v=(b-a).normalized()
    u=v.cross(Vector((1,0,0))).normalized();w=v.cross(u)
    surface([[tuple(p+radius*(u*math.cos(i*math.tau/9)+w*math.sin(i*math.tau/9))) for i in range(9)] for p,radius in [(a,r),(b,s)]],0)
limb((0,0,0),(.32,8.3,.1),.48,.12)
for j in range(25):
    a=j*2.399;y=4.6+j*.17;length=3.3*(1-(j/31)**2)
    x,z=length*math.cos(a),length*math.sin(a)
    limb((.2,y-1.25,.08),(x*.68,y-.56,z*.68),.18,.085)
    limb((x*.68,y-.56,z*.68),(x,y+.36,z),.085,.035)
    for k in range(3):
        cx=x+rng.uniform(-.65,.65);cz=z+rng.uniform(-.65,.65);cy=y+rng.uniform(-.2,.35)
        rings=[]
        for h,r in [(0,.22),(.18,.90),(.54,1.15),(.84,.8),(1.02,.18)]:
            rings.append([(cx+math.cos(i*.628)*r*(1+rng.random()*.3),cy+h,cz+math.sin(i*.628)*r) for i in range(10)])
        surface(rings,lambda row,i:1 if row<1 else 2+(i+j)%2)
finish('pine',0)
for j in range(5):
    cx,cz=rng.uniform(-4,4),rng.uniform(-2,2);a0=rng.random()*3
    profile=[rng.uniform(.72,1.27) for _ in range(12)]
    rings=[]
    for row,(h,r) in enumerate([(0,1.23),(.56,1.18),(.74,1.04),(1.15,1.12),(1.34,.98),(2.1,.90),(2.32,.68)]):
        rings.append([(cx+math.cos(a0+i*math.tau/12)*4*r*profile[i]+h*.22,h*(1+j*.21)+.17*math.sin(i+1),cz+math.sin(a0+i*math.tau/12)*2.6*r*profile[i]) for i in range(12)])
    surface(rings,lambda row,i:[5,4,6,5,4,6][row])
finish('bluff',24)
def block(x,y,z,w,h,d,mat):
    surface([[(x+sx*w/2,y+dy,z+sz*d/2) for sx,sz in [(-1,-1),(1,-1),(1,1),(-1,1)]] for dy in [0,h]],mat)
block(0,0,0,16,.55,9,5);block(0,.55,0,15.65,5.05,8.4,7)
for side in [-1,1]:
    z=side*4.24
    for i in range(7):
        x=(i-3)*2.16
        block(x,1.32,z,1.66,2.95,.12,9)
        for pane in [-1,1]:
            for row in range(3):block(x+pane*.39,1.48+row*.88,z+side*.09,.68,.76,.07,10)
        block(x,1.15,z,1.88,.18,.52,8)
        block(x+1.04,.5,z,.28,4.98,.45,8)
    for j in range(3):block(0,4.75+j*.24,z,16,.15,.48+j*.16,8)
for i in range(3):
    x=-5.2+i*5.2
    surface([[(x-2.65,5.5,z),(x+2.65,5.5,z),(x+2.65,7.7,z)] for z in [-4.65,4.65]],9)
    for j in range(8):block(x+2.64,5.68,-4+j*1.12,.12,1.75,.97,12)
    for j in range(18):block(x-2.54+j*.29,5.54+j*.12,0,.14,.09,9.28,9)
block(-6,5.4,2,.91,4.7,.94,11);block(-6,10,2,1.18,.32,1.18,8)
finish('works',48)
(root/'src/assets/landscape.json').write_text(json.dumps(assets,separators=(',',':')))
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'circuit-landscape.blend'))

