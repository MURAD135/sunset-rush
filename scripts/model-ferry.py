"""Author the twin-hull passenger ferry and a timber promenade module in Blender."""
import bpy
import json
import math
import sys
from pathlib import Path
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(Path(__file__).resolve().parent))
from scenery_bake import setup_cycles, bake_mesh

setup_cycles(32)
palette = ['264957', 'ded6bc', '466f88', '364447', 'bd7347', '95745b', '576560', 'e5be71']
hull, ivory, glass, steel, copper, wood, concrete, lamp = range(8)
points, faces, slots = [], [], []
assets = {}

def skin(rings, slot):
    start = len(points)
    n = len(rings[0])
    for ring in rings:
        points.extend(ring)
    for j in range(len(rings)-1):
        for i in range(n):
            a = start+j*n+i
            b = start+j*n+(i+1)%n
            faces.append((a,b,b+n,a+n))
            slots.append(slot)
    faces.extend([tuple(reversed(range(start,start+n))), tuple(range(start+(len(rings)-1)*n,start+len(rings)*n))])
    slots.extend([slot,slot])

def box(x,y,z,w,h,d,slot):
    # Bottom-to-top rings, counterclockwise viewed from above.
    skin([[(x+sx*w*.5,yy,z+sz*d*.5) for sx,sz in [(-1,-1),(-1,1),(1,1),(1,-1)]] for yy in [y,y+h]],slot)

def rod(a,b,r,slot,sides=8):
    a,b=Vector(a),Vector(b)
    axis=(b-a).normalized()
    u=axis.cross(Vector((0,1,0)) if abs(axis.y)<.95 else Vector((1,0,0))).normalized()
    v=axis.cross(u)
    skin([[tuple(p+r*(u*math.cos(i*math.tau/sides)+v*math.sin(i*math.tau/sides))) for i in range(sides)] for p in (a,b)],slot)

def finish(name,offset):
    assets[name]=bake_mesh(name,offset,points,faces,slots,palette,(wood,copper) if name=='walkway' else ())
    points.clear();faces.clear();slots.clear()

# A fine entry and hard chines taper separately on each demi-hull.
stations=[(-12,.10),(-11,.60),(-9.8,.88),(-6,1),(4.8,1),(7.6,.90),(9.8,.65),(11.2,.34),(12,.02)]
for side in [-1,1]:
    for low,high,width_low,width_high,material in [(-.67,.18,.34,.84,hull),(.18,.42,.84,.97,copper),(.42,1.12,.97,1.04,ivory)]:
        skin([[(side*2.48+sx*width*factor,y,z) for sx,y,width in [(-1,low,width_low),(1,low,width_low),(1,high,width_high),(-1,high,width_high)]]
              for z,factor in stations],material)

def deck(width,y,height,front,back,slot):
    outline=[(-width,back+.7),(-width,front-2.1),(-width*.78,front-.68),(-width*.43,front),(width*.43,front),(width*.78,front-.68),(width,front-2.1),(width,back+.7),(width*.8,back),(-width*.8,back)]
    skin([[(x,yy,z) for x,z in outline] for yy in [y,y+height]],slot)

deck(3.56,1.03,.34,10.2,-10.6,steel)
deck(3.43,1.37,.14,10,-10.5,wood)
deck(2.93,1.51,.65,7.98,-7.5,ivory)
deck(2.91,2.16,1.15,7.92,-7.45,glass)
deck(3.19,3.32,.26,8.08,-7.7,ivory)
deck(2.21,3.58,.46,6.29,1.15,ivory)
deck(2.18,4.04,.93,6.24,1.19,glass)
deck(2.38,4.97,.17,6.45,1.03,ivory)
for side in [-1,1]:
    for j in range(10):
        z=-7.1+j*1.40
        box(side*2.94,2.12,z,.085,1.25,.105,ivory)
    for z in [1.7,3.21,4.73]:
        box(side*2.19,4.04,z,.07,.95,.105,steel)
    for z in [-9.8,-8.5,7.7,9.05]:
        rod((side*3.20,1.50,z),(side*3.20,2.39,z),.047,steel)
    for a,b in [(-10,-7.82),(7.55,9.22)]:
        for y in (1.99,2.39):
            rod((side*3.2,y,a),(side*3.2,y,b),.037,ivory)
    for z in [-6.3,-3.1,.1,3.3,6.5]:
        rod((side*3.55,.64,z),(side*3.55,1.25,z+.09),.16,steel,12)
    rod((side*1.39,3.57,-5.5),(side*1.39,4.61,-6),.23,steel,14)
    for j in range(5):
        box(side*1.39-.28,4.02+j*.10,-5.82,.56,.045,.37,ivory)
rod((0,5.12,3.68),(0,7.12,3.59),.066,steel)
rod((-.81,6.55,3.61),(.81,6.55,3.61),.048,ivory)
box(-.68,6.50,3.62,.25,.16,.2,lamp)
for x in [-1.36,0,1.36]:
    box(x-.40,1.52,-9.1,.81,.58,.46,ivory)
    box(x-.40,2.10,-9.27,.81,.32,.095,hull)
finish('ferry',0)

# A pile-supported boarding deck with timber nosings, slatted benches and canopy.
for i in range(80):
    box(-9.875+i*.25,0,0,.242,.17,4.5,wood if i%7 else copper)
for x in [-9,-5.4,-1.8,1.8,5.4,9]:
    for z in [-1.86,1.86]:
        rod((x,-1.5,z),(x,.02,z),.17,concrete,12)
    rod((x,.17,2.11),(x,1.23,2.11),.055,steel)
for y in [.66,1.22]:
    rod((-9.95,y,2.11),(9.95,y,2.11),.039,steel)
for x in [-5.8,2.6]:
    for side in [-1,1]:
        box(x+side*.73,.17,-.47,.13,.47,.67,steel)
    for j in range(4):
        box(x,.64,-.67+j*.15,1.98,.07,.125,wood)
    for y in [.84,1.06]:
        box(x,y,-.78,1.98,.16,.12,wood)
for x in [-8.6,-1.1,7.6]:
    for z in [-1.65,.86]:
        rod((x,.17,z),(x,3.7,z),.085,steel)
    rod((x,3.68,-2.07),(x,3.68,1.30),.105,wood)
    box(x,3.53,-.35,1.28,.09,.17,lamp)
for j in range(13):
    box(-.5,3.78,-2+j*.274,17.7,.16,.13,wood)
finish('walkway',34)

review=root/'artifacts/v5/blender';review.mkdir(parents=True,exist_ok=True)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(review/'passenger-ferry-and-boarding-deck.blend'))
output=Path(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else root/'src/assets/berth.json'
output.write_text(json.dumps(assets,separators=(',',':')))

