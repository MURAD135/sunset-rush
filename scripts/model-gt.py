"""Rebuild the original fastback tooling with Blender --background --python scripts/model-gt.py."""
import bpy
import json
import math
from pathlib import Path

root = Path(__file__).resolve().parents[1]
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
parts = {}
def surface(name, rows, closed=False, subdivision=2):
    count = len(rows[0])
    verts = [(x, -z, y) for row in rows for x, y, z in row]
    faces = []
    for j in range(len(rows)-1):
        for i in range(count if closed else count-1):
            a, b = j*count+i, j*count+(i+1)%count
            faces.append((a, a+count, b+count, b))
    if closed:
        faces.extend([tuple(reversed(range(count))), tuple(range(len(verts)-count,len(verts)))])
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    # Orient the closed body before smoothing.
    import bmesh
    bm=bmesh.new(); bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh); bm.free()
    modifier=obj.modifiers.new("Coachwork curvature",'SUBSURF')
    modifier.levels=subdivision; modifier.render_levels=subdivision
    evaluated=obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    m=evaluated.to_mesh(); m.calc_loop_triangles()
    pos=[[round(v.co.x*10000),round(v.co.z*10000),round(-v.co.y*10000)] for v in m.vertices]
    parts[name]={'p':[n for v in pos for n in v],'i':[n for t in m.loop_triangles for n in t.vertices]}
    evaluated.to_mesh_clear()
# Cross sections use a narrow undertray, rising wheel openings and compound
# shoulders. Front is +Z in the game. Coordinates below are metres.
hull=[]
for z,width,deck in [(-2.34,.67,.71),(-2.32,.86,.76),(-2.16,.99,.81),(-1.98,1.02,.88),(-1.76,1.06,.89),(-1.40,1.065,.90),(-1.04,1.035,.86),(-.84,1,.82),(-.45,.98,.78),(.25,.975,.77),(.85,.99,.79),(1.04,1.02,.78),(1.40,1.04,.75),(1.76,1.015,.71),(1.99,.98,.65),(2.20,.92,.57),(2.34,.74,.50),(2.38,.63,.48)]:
    arch = max(0,1-(min(abs(z-1.40),abs(z+1.40))/.55)**2)**.5
    sill=.275+.65*arch
    shoulder=max(deck+.075,sill+.065)
    half=[(0,deck),(.36*width,deck+.008),(.70*width,deck+.042),(.86*width,shoulder),(.99*width,shoulder-.015),(width,(shoulder+sill)*.5),(width*.998,sill),(width*.80,sill-.025),(.70*width,.25)]
    ring=half+[(-x,y) for x,y in reversed(half[1:])]
    hull.append([(x,y,z) for x,y in ring])
surface('shell',hull,True)
# Panoramic canopy with continuous side glass and a separate pressed roof.
canopy=[]
roof=[]
for z,w,top,base in [(-1.67,.65,.856,.81),(-1.59,.70,.90,.82),(-1.18,.77,1.14,.82),(-.74,.79,1.34,.82),(-.46,.795,1.39,.82),(-.08,.79,1.39,.81),(.15,.775,1.35,.80),(.48,.76,1.15,.79),(.87,.70,.852,.785),(.90,.66,.817,.78)]:
    canopy.append([(-w,base,z),(-w*.90,base+(top-base)*.55,z),(-w*.72,top-.025,z),(-w*.47,top,z),(0,top+.018,z),(w*.47,top,z),(w*.72,top-.025,z),(w*.90,base+(top-base)*.55,z),(w,base,z)])
    if -.75<z<.16:
        roof.append([(-w*.73,top-.007,z),(-w*.56,top+.021,z),(0,top+.036,z),(w*.56,top+.021,z),(w*.73,top-.007,z)])
surface('canopy',canopy)
surface('roof',roof)
# Raised intake surround: outer painted lip rolls inward to a recessed throat.
# Four transverse rings close the shell while leaving the central aperture open.
intake=[]
for w,h,depth in [(.745,.092,0),(.75,.098,.015),(.68,.068,.022),(.635,.054,-.029)]:
    ring=[]
    for i in range(32):
        a=2*math.pi*i/32
        x=w*math.copysign(abs(math.cos(a))**.66,math.cos(a))
        y=.36+h*math.copysign(abs(math.sin(a))**.72,math.sin(a))
        ring.append((x,y,2.412-.235*(abs(x)/.75)**2+depth))
    intake.append(ring+[ring[0]])
surface('intake',intake,subdivision=1)
out=root/'src/assets/fastback.json'
out.write_text(json.dumps(parts,separators=(',',':'))+'\n',encoding='utf8')
review=root/'artifacts/v4'
review.mkdir(parents=True,exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(review/'fastback.glb'),export_format='GLB',export_apply=True)
print(out, sum(len(p['i'])//3 for p in parts.values()),'triangles')

# Individual body stations. Width and deck height at tail, haunch, sill,
# front axle, bonnet and nose. Wheel centres stay compatible with the chassis.
stations = [-2.34,-1.65,-.55,.45,1.40,2.03,2.38]
bodies = {
    'hyper':      ([.76,1.12,.89,.94,1.07,.92,.65],[.83,.94,.76,.77,.68,.51,.43]),
    'rally':      ([.91,1.09,.99,1.00,1.08,1.00,.84],[.86,.96,.88,.87,.86,.73,.64]),
    'berlinetta': ([.72,1.13,.94,.91,1.02,.93,.69],[.78,1.00,.77,.75,.69,.53,.45]),
    'tourer':     ([.77,1.04,.99,.97,1.03,.96,.74],[.78,.91,.81,.81,.82,.71,.55]),
    'sportback':  ([.87,1.04,1.00,.99,1.01,.94,.78],[.92,.99,.87,.86,.80,.69,.55]),
    'muscle':     ([.92,1.13,1.01,1.00,1.08,1.01,.89],[.84,.98,.84,.86,.87,.78,.63]),
    'electric':   ([.73,1.04,.98,.99,1.01,.88,.64],[.85,.94,.82,.80,.69,.57,.48]),
}
def interpolate(z, values):
    for j in range(1,len(stations)):
        if z<=stations[j]:
            t=max(0,(z-stations[j-1])/(stations[j]-stations[j-1]))
            return values[j-1]*(1-t)+values[j]*t
    return values[-1]
fleet={}
for name,(widths,decks) in bodies.items():
    rows=[]
    for ring in hull:
        z=ring[0][2]
        width=interpolate(z,widths)
        top=interpolate(z,decks)
        arch=max(0,1-(min(abs(z-1.4),abs(z+1.4))/.55)**2)**.5
        bottom=.26+.65*arch
        belt=max(top+.045,bottom+.06)
        shoulder=.82 if name in ('muscle','rally','sportback') else .67
        half=[(0,top),(.36*width,top+.018),(shoulder*width,top+.04),(.92*width,belt),(width,belt-.025),(width,(belt+bottom)*.5),(.99*width,bottom),(.8*width,bottom-.03),(.70*width,.25)]
        rows.append([(x,y,z) for x,y in half+[(-x,y) for x,y in reversed(half[1:])]])
    surface(name,rows,True,1)
    fleet[name]={**parts.pop(name),'widths':widths,'decks':decks}
(root/'src/assets/fleet.json').write_text(json.dumps(fleet,separators=(',',':'))+'\n',encoding='utf8')
