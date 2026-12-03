"""Build the Streamline Moderne ferry terminal and coastal agave beds in Blender."""
import bpy, json, math, random, sys
from pathlib import Path
root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(Path(__file__).resolve().parent))
from scenery_bake import setup_cycles, bake_mesh
setup_cycles(24)
stone,cream,glass,brass,steel,plinth,green,teal,bloom = range(9)
palette=['ccac92','ebe1c4','466d83','ac884d','41545b','8d796a','59715b','6e947f','bb8b51']
points,faces,slots=[],[],[]
assets={}

def poly(indices,slot):
    faces.append(tuple(indices));slots.append(slot)

def shell(lower,upper,slot):
    start=len(points);count=len(lower);points.extend(lower+upper)
    for i in range(count):
        a=start+i;b=start+(i+1)%count
        poly([a,a+count,b+count,b],slot)
    poly(range(start,start+count),slot)
    poly(reversed(range(start+count,start+2*count)),slot)

def block(x,y,z,w,h,d,slot,radius=0):
    path=[]
    if radius:
        r=min(radius,w*.49,d*.49)
        for j,(sx,sz) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
            for i in range(7):
                a=(j+i/6)*math.pi/2
                path.append((x+sx*(w/2-r)+r*math.cos(a),z+sz*(d/2-r)+r*math.sin(a)))
    else:path=[(x-w/2,z-d/2),(x+w/2,z-d/2),(x+w/2,z+d/2),(x-w/2,z+d/2)]
    shell([(a,y,b) for a,b in path],[(a,y+h,b) for a,b in path],slot)

def finish(name,offset):
    assets[name]=bake_mesh(name,offset,points,faces,slots,palette)
    points.clear();faces.clear();slots.clear()

# Raised limestone podium, two gallery decks and a curved observation room.
block(0,0,0,20,.55,9,plinth,1.15)
for level,(width,depth,h) in enumerate([(19.5,8.6,3.75),(17.4,7.8,3.15),(12.8,6.2,2.6)]):
    y=[.55,4.3,7.45][level]
    block(0,y,0,width,h,depth,stone,1.24)
    block(0,y+.88,0,width+.08,h-1.52,depth+.08,glass,1.24)
    for face in [-1,1]:
        for i in range(-int(width/2)+2,int(width/2)-1):
            block(i,y+.76,face*(depth/2+.07),.13,h-1.30,.21,cream)
        block(0,y+1.47,face*(depth/2+.13),width-2.45,.075,.09,brass)
    for j in range(3):
        block(0,y+h-.35+j*.12,0,width+.38+j*.1,.095,depth+.38+j*.1,cream,1.33)
# Tall fluted clock pylon frames the entrance canopy.
block(-4.7,0,3.8,3.1,13.1,2.45,cream,.35)
for i in range(-3,4):block(-4.7+i*.34,.5,5.025,.115,12.35-abs(i)*.39,.22,stone,.04)
block(-4.7,10.7,5.13,1.85,1.85,.13,steel,.14)
for i in range(12):
    a=i*math.tau/12
    block(-4.7+.73*math.sin(a),11.61+.73*math.cos(a),5.22,.09,.12,.055,cream)
block(-4.7,11.56,5.26,.08,.57,.06,brass);block(-4.71,11.57,5.27,.48,.08,.06,brass)
block(2.6,3.13,4.64,9.5,.30,2.83,cream,1.13)
for x in [-1.0,2.6,6.2]:block(x,.35,5.34,.19,2.79,.19,brass,.06)
for step in range(4):block(2.6,0,5.78-step*.35,8.7,.12*(step+1),.50,plinth)
finish('terminal',0)

rng=random.Random(932)
for plant in range(6):
    angle=plant*2.399;cx=math.cos(angle)*plant*.27;cz=math.sin(angle)*plant*.27
    size=.61+rng.random()*.45
    for i in range(27):
        a=i*2.399+plant;length=size*(.72+.25*rng.random());rise=.56+.65*(i/27)
        start=len(points)
        for j in range(7):
            t=j/6;reach=length*(t**1.24)*(1-.49*i/27)
            width=(.026+.115*math.sin(math.pi*t)**.72)*(1-.96*t**6)
            height=rise*size*math.sin(t*1.73)
            x=cx+math.cos(a)*reach;z=cz+math.sin(a)*reach
            for edge in [-1,0,1]:
                points.append((x-edge*width*math.sin(a),height+(1-abs(edge))*width*.55,z+edge*width*math.cos(a)))
            if j:
                k=start+j*3
                for col in range(2):poly([k-3+col,k+col,k+1+col,k-2+col],green if col==0 else teal)
finish('agave',27)
out=root/'artifacts/v5/blender';out.mkdir(parents=True,exist_ok=True)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'ferry-terminal-and-agave.blend'))
output=Path(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else root/'src/assets/promenade.json'
output.write_text(json.dumps(assets,separators=(',',':')))

