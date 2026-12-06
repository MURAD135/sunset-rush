"""Build rolled exhaust finishers, EV aero vanes and animated grandstand spectators in Blender."""
import base64, bpy, json, math, struct, sys
from pathlib import Path
from mathutils import Vector
root = Path(__file__).resolve().parents[1]
review = root / 'artifacts/v5/blender'
review.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
parts, points, faces, colors = {}, [], [], []

def rings(levels, tint=255):
    start, size = len(points), len(levels[0])
    for ring in levels:
        points.extend(ring)
        colors.extend([tint]*size)
    for row in range(len(levels)-1):
        for i in range(size):
            a=start+row*size+i; b=start+row*size+(i+1)%size
            faces.append((a,b,b+size,a+size))

def ellipse(cx,cz,height,rx,rz,n=12):
    return [(cx+rx*math.cos(i*math.tau/n),height,cz+rz*math.sin(i*math.tau/n)) for i in range(n)]

def limb(start,end,r1,r2,tint):
    a,b=Vector(start),Vector(end)
    axis=(b-a).normalized();u=axis.cross(Vector((0,0,1))).normalized();v=axis.cross(u)
    rings([[tuple(p+r*(math.cos(i*math.tau/8)*u+math.sin(i*math.tau/8)*v)) for i in range(8)]
           for p,r in [(a,r1),(b,r2)]],tint)

def save(name,offset):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([(x,-z,y) for x,y,z in points],[],faces)
    mesh.update();mesh.calc_loop_triangles()
    obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj);obj.location.x=offset
    # The runtime derives smooth normals from these shared profiles.
    tri=[v for face in mesh.loop_triangles for v in face.vertices]
    enc=lambda data:base64.b64encode(data).decode('ascii')
    coords=[round(v*10000) for p in points for v in p]
    parts[name]={'xyz':enc(struct.pack('<'+'h'*len(coords),*coords)), 'tri':enc(struct.pack('<'+'H'*len(tri),*tri))}
    if name in ('jacket','face'):parts[name]['shade']=enc(bytes(colors))
    points.clear();faces.clear();colors.clear()

# Tapered shoulders, bent elbows, jeans and shoes are one instanced body.
rings([ellipse(0,0,y,x,z) for y,x,z in [(0.22,.16,.105),(.41,.215,.13),(.79,.246,.145),(.93,.19,.1),(1,.085,.076)]][::-1])
for side in [-1,1]:
    limb((side*.106,.32,0),(side*.11,-.09,.03),.096,.071,83)
    limb((side*.11,-.09,.03),(side*.125,-.41,-.015),.075,.045,67)
    rings([ellipse(side*.126,.051,y,x,z) for y,x,z in [(-.40,.068,.092),(-.49,.079,.136),(-.499,.005,.005)]],43)
    limb((side*.208,.81,0),(side*.29,.59,.044),.086,.064,240)
    limb((side*.29,.59,.044),(side*.214,.67,.226),.063,.047,217)
save('jacket',0)
rings([ellipse(0,0,y,x,z) for y,x,z in [(.17,.018,.018),(.156,.083,.095),(.074,.107,.117),(-.019,.099,.11),(-.105,.065,.07),(-.115,.014,.02)]])
rings([ellipse(0,-.018,y,x,z) for y,x,z in [(.18,.013,.02),(.165,.087,.089),(.099,.111,.117),(.068,.109,.108)]],64)
save('face',1)

# Lip rolls back into the bore. The darker sleeve is a second, recessed shell.
for name,wide,tall,power in [('round',.094,.089,1),('oval',.145,.068,1),('rect',.141,.067,.48)]:
    for finish,profile in [('rim',[(.70,-.105),(.95,-.075),(1,0),(.98,.012),(.84,.010),(.79,-.014)]),
                           ('bore',[(.79,-.014),(.73,-.085),(.61,-.128),(.011,-.129)])]:
        levels=[]
        for r,depth in profile:
            ring=[]
            for i in range(40):
                a=i*math.tau/40;c,s=math.cos(a),math.sin(a)
                x=math.copysign(abs(c)**power,c)*r*wide;y=math.copysign(abs(s)**power,s)*r*tall
                ring.append((x,y,-depth-.25*y))
            levels.append(ring)
        rings(levels[::-1]);save(name+'_'+finish,2+len(parts)*.38)
# Faring blade narrows into a swept trailing edge.
rings([[(x,y,z) for x,z in [(-w,.19),(w,.19),(w*.4,-.20),(-w*.4,-.20)]]
       for y,w in [(.07,.014),(-.06,.011),(-.10,.003)]])
save('vane',7)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(review/'paddock-details.blend'))
out=Path(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else root/'src/assets/paddock.json'
out.write_text(json.dumps(parts,separators=(',',':')))
print('Exported',len(parts),'mesh groups.')

