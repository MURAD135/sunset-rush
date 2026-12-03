"""Build eight model-specific glasshouses and interiors. Run in Blender background."""
from base64 import b64encode
from collections import defaultdict
import json
import math
from pathlib import Path
import struct
import bpy

root = Path(__file__).resolve().parents[1]
assets = root / 'src/assets'
out = root / 'artifacts/v5/blender'
out.mkdir(parents=True, exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

# Rear cowl, roof start, roof end, front cowl, belt height, crown, half-width
# at belt and roof, rear wheelhouse style. Coordinates are unscaled chassis metres.
profiles = [
    ('gt',        -1.59,-.76,-.06,.91,.81,1.40,.79,.56,'coupe'),
    ('hyper',     -1.42,-.73, .16,1.16,.77,1.24,.76,.49,'mid'),
    ('rally',     -1.64,-1.40,.12, .80,.89,1.55,.82,.66,'hatch'),
    ('berlinetta',-1.25,-.65, .23,1.11,.77,1.28,.76,.52,'mid'),
    ('tourer',    -1.75,-.92,-.17,.72,.82,1.37,.81,.59,'touring'),
    ('sportback', -1.73,-1.13,.14, .93,.87,1.48,.82,.64,'hatch'),
    ('muscle',    -1.70,-.98,-.24,.62,.86,1.37,.84,.66,'coupe'),
    ('electric',  -1.79,-1.01,.21,1.18,.81,1.44,.83,.59,'touring'),
]
colors={'roof':(.14,.47,.50),'glass':(.12,.22,.26),'posts':(.05,.07,.08),
        'seats':(.16,.145,.13),'dash':(.07,.085,.09),'trim':(.43,.49,.50),
        'rim':(.46,.48,.51),'rubber':(.023,.025,.029),'stop':(.85,.025,.016),'led':(.91,.92,.84)}
materials={}
for label,rgb in colors.items():
    mat=bpy.data.materials.new(label);mat.diffuse_color=(*rgb,.44 if label=='glass' else 1)
    mat.use_nodes=True
    bsdf=mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value=(*rgb,1)
    bsdf.inputs['Roughness'].default_value=.14 if label=='glass' else .42
    if label in ('rim','trim','roof'):bsdf.inputs['Metallic'].default_value=.77
    if label in ('stop','led'):
        bsdf.inputs['Emission Color'].default_value=(*rgb,1)
        bsdf.inputs['Emission Strength'].default_value=1.6
    if label=='glass':bsdf.inputs['Alpha'].default_value=.43
    materials[label]=mat

def mix(a,b,t):return a+(b-a)*t
def merge(meshes,kind,vertices,faces):
    pts,polys=meshes[kind];offset=len(pts)
    pts.extend(vertices);polys.extend(tuple(i+offset for i in face) for face in faces)

def patch(meshes,kind,point,nu=10,nv=5,reverse=False):
    pts=[point(i/nu,j/nv) for j in range(nv+1) for i in range(nu+1)]
    faces=[]
    for j in range(nv):
        for i in range(nu):
            k=j*(nu+1)+i
            quad=(k,k+1,k+nu+2,k+nu+1)
            faces.append(quad[::-1] if reverse else quad)
    merge(meshes,kind,pts,faces)

def cushion(meshes,kind,center,radii,recline=0):
    def point(u,v):
        lon,lat=u*2*math.pi,(v-.5)*math.pi
        def curve(n):return math.copysign(abs(n)**.63,n)
        y=curve(math.sin(lat))
        return (center[0]+radii[0]*curve(math.cos(lat)*math.cos(lon)),
                center[1]+radii[1]*y,
                center[2]+radii[2]*curve(math.cos(lat)*math.sin(lon))-y*recline)
    patch(meshes,kind,point,16,8,True)

def wheel(meshes,x,y,z):
    def rim(u,v):
        a,b=u*2*math.pi,v*2*math.pi
        radius=.132+.015*math.cos(b)
        return (x+radius*math.cos(a),y+radius*math.sin(a),z+.015*math.sin(b)+.034*math.sin(a))
    patch(meshes,'dash',rim,24,6)
    cushion(meshes,'trim',(x,y,z),(.096,.034,.022))

def encode(values,fmt):
    return b64encode(struct.pack('<'+str(len(values))+fmt,*values)).decode('ascii')

def road_wheel(index):
    parts=defaultdict(lambda:([],[]))
    spokes=[10,7,8,5,15,9,5,6][index]
    sweep=[.15,.61,.04,.52,.28,.33,.08,.68][index]
    for j in range(spokes):
        def blade(u,v):
            r=.062+u*.23
            width=.018+(.044 if index in (1,6,7) else .021)*math.sin(u*math.pi)
            angle=j*math.tau/spokes+sweep*u+(v-.5)*width/r
            return (.148-.024*math.sin(u*math.pi)+.004*math.cos(v*math.pi*2),r*math.sin(angle),r*math.cos(angle))
        patch(parts,'rim',blade,9,3,True)
    def tyre(u,v):
        # Rounded sidewalls and a broad tread with a central circumferential groove.
        a,b=u*math.tau,v*math.tau
        r=.348+.073*math.copysign(abs(math.cos(b))**.50,math.cos(b))
        x=.116*math.copysign(abs(math.sin(b))**.75,math.sin(b))
        if abs(x)<.010 and r>.40:r-=.004
        return (x,r*math.sin(a),r*math.cos(a))
    patch(parts,'rubber',tyre,48,24,True)
    def lip(u,v):
        a,b=u*math.tau,v*math.tau;r=.29+.011*math.cos(b)
        return (.13+.014*math.sin(b),r*math.sin(a),r*math.cos(a))
    patch(parts,'rim',lip,40,8,True)
    return parts

def build_group(name,kind,pts,faces,collection):
    mesh=bpy.data.meshes.new(name+' '+kind)
    mesh.from_pydata([(x,-z,y) for x,y,z in pts],[],faces);mesh.update()
    obj=bpy.data.objects.new(mesh.name,mesh);collection.objects.link(obj)
    obj.data.materials.append(materials[kind])
    for p in mesh.polygons:p.use_smooth=True
    mesh.calc_loop_triangles()
    xyz=[round(c*10000) for v in pts for c in v]
    indices=[i for tri in mesh.loop_triangles for i in tri.vertices]
    return {'xyz':encode(xyz,'h'),'tri':encode(indices,'H')}

fleet={}
display_roots=[]
shells=json.loads((assets/'fleet.json').read_text())
gt=json.loads((assets/'fastback.json').read_text())['shell']
for index,(name,rear,back,front,nose,belt,top,width,narrow,style) in enumerate(profiles):
    collection=bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(collection)
    meshes=defaultdict(lambda:([],[]))
    def station(z):
        if z<back:return (z-rear)/(back-rear)
        if z>front:return (nose-z)/(nose-front)
        return 1
    def crown(u,z):
        h=max(0,min(1,station(z)))
        w=mix(width,narrow,h)
        bow=math.sin(math.pi*(z-rear)/(nose-rear))
        return (u*w, belt+(top-belt)*h+.055*(1-u*u)*(.28+.72*h)+.024*bow*h,
                z+.10*(1-u*u)*(1-h)*(1 if z>front else -1))
    def top_panel(kind,z1,z2):
        def top_point(u,v):
            x,y,z=crown(u*2-1,mix(z1,z2,v))
            return x,y+(.004 if kind=='posts' else 0),z
        patch(meshes,kind,top_point,16,7,True)
    top_panel('glass',rear,back);top_panel('roof',back,front);top_panel('glass',front,nose)
    for z1,z2 in [(rear,rear+.038),(back-.026,back),(front,front+.026),(nose-.038,nose)]:
        top_panel('posts',z1,z2)
    for side in [-1,1]:
        def sidewall(z,v,offset=0):
            tx,ty,tz=crown(side,z)
            swell=.025*math.sin(math.pi*v)
            return (side*(mix(width,abs(tx),v)+swell+offset),mix(belt-.012,ty,v),tz)
        # Painted pillars on the front and rear glazing carry a visible section
        # across the screen as well as the return into the door aperture.
        for z1,z2,fraction in [(front,nose,.085),(rear,back,.17 if style=='coupe' else .105)]:
            def pillar(u,v):
                x,y,z=crown(side*(1-fraction*v),mix(z1,z2,u))
                return x+side*.009,y+.012,z
            patch(meshes,'roof',pillar,14,4,reverse=side<0)
        for z1,z2 in [(rear,back),(back,front),(front,nose)]:
            patch(meshes,'glass',lambda u,v:sidewall(mix(z1,z2,u),v),reverse=side>0)
            patch(meshes,'roof',lambda u,v:sidewall(mix(z1,z2,u),.946+.054*v,.006),reverse=side>0)
            patch(meshes,'trim',lambda u,v:sidewall(mix(z1,z2,u),.032*v,.006),reverse=side>0)
        for z1,z2,kind in [(rear,back,'roof'),(front,nose,'posts')]:
            # Structural sail and A pillar follow the glass edge up its slope.
            thick=.18 if kind=='roof' and style in ('mid','coupe') else .065
            patch(meshes,kind,lambda u,v:sidewall(mix(z1,z2,u),1-v*thick,.008),reverse=side<0)
        split=mix(back,front,.3 if style=='hatch' else .17)
        patch(meshes,'posts',lambda u,v:sidewall(split+(u-.5)*.058+v*.038,v,.005),reverse=side>0)
        cushion(meshes,'dash',(side*(width-.057),belt-.12,(nose+rear)/2),
                (.071,.164,(nose-rear)*.465))
    seat_z=mix(back,front,.54)
    cushion(meshes,'dash',(0,belt-.26,(rear+nose)/2),(width-.025,.07,(nose-rear)*.48))
    cushion(meshes,'dash',(0,belt-.034,mix(rear,back,.38)),(width-.025,.082,.24))
    for sign in [-1,1]:
        x=sign*width*.46
        cushion(meshes,'seats',(x,belt-.135,seat_z),(.23,.076,.25))
        cushion(meshes,'seats',(x,belt+.045,seat_z-.15),(.208,.191,.071),.067)
        cushion(meshes,'seats',(x,belt+.277,seat_z-.224),(.115,.086,.066))
        for edge in [-1,1]:
            cushion(meshes,'dash',(x+edge*.170,belt+.057,seat_z-.12),(.045,.150,.07),.051)
        if style in ('touring','hatch'):
            cushion(meshes,'seats',(x,belt+.093,mix(rear,back,.83)),(.21,.101,.105))
    dash_z=mix(front,nose,.58)
    cushion(meshes,'dash',(0,belt+.009,dash_z),(.72,.099,.22))
    cushion(meshes,'dash',(-width*.46,belt+.111,dash_z-.12),(.201,.055,.10))
    cushion(meshes,'trim',(0,belt-.064,seat_z+.12),(.081,.056,.27))
    wheel(meshes,-width*.46,belt+.127,dash_z-.27)
    hull=gt if index==0 else shells[name]
    # Luminous blades have different cut lines, clusters and lengths on each nose and tail.
    for side in [-1,1]:
        count=[2,3,1,2,1,2,3,1][index]
        for bar in range(count):
            def blade(u,v):
                x=.36+.51*u
                y=(hull.get('decks',[.71])[0])+.016+.052*bar+.030*(u-.5)
                return (side*x,y+.013*v,-2.366+.157*u**2)
            patch(meshes,'stop',blade,12,2,side<0)
        def lamp(u,v):
            return (side*(.43+.45*u),.56+.092*u+.014*v,2.335-.275*u*u)
        patch(meshes,'led',lamp,12,2,side>0)
    fleet[name]={kind:build_group(name,kind,*geometry,collection) for kind,geometry in meshes.items()}
    parts=road_wheel(index)
    for z in (-1.40,1.40):
        for side in (-1,1):
            for kind,(points,faces) in parts.items():
                vertices=[(side*(.92+x),.44+y,z+dz) for x,y,dz in points]
                shape=build_group(name,kind,vertices,[p[::-1] if side<0 else p for p in faces],collection)
                if kind=='rim' and z>0 and side==1:
                    shape['xyz']=encode([round(v*10000) for xyz in points for v in xyz],'h')
                    fleet[name]['rim']=shape
    vertices=[(x/10000,y/10000,z/10000) for x,y,z in zip(*[iter(hull['p'])]*3)]
    faces=[]
    for face in zip(*[iter(hull['i'])]*3):
        # Open the actual body under the glass. Keep a narrow painted sill and cowl.
        pts=[vertices[i] for i in face]
        if all(abs(x)<width-.04 and rear+.065<z<nose-.065 and y>belt-.22 for x,y,z in pts):continue
        faces.append(face)
    build_group(name,'roof',vertices,faces,collection)
    fleet[name]['bodyIndices']=encode([i for face in faces for i in face],'H')
    # The exchange model uses the same track, roof height and axle spacing as the game.
    width_scale=[1,1.08,.92,1.04,1.04,.97,1.06,1][index]
    height_scale=[1,.83,1.13,.90,.97,1.09,1.03,.95][index]
    wheelbase=[2.70,2.66,2.54,2.64,2.80,2.68,2.84,2.88][index]
    front_weight=[.53,.43,.58,.44,.51,.61,.56,.49][index]
    root_object=bpy.data.objects.new(name+' assembly',None)
    for obj in list(collection.objects):
        obj.parent=root_object
        obj.location.y+=(front_weight-.5)*2.8
    collection.objects.link(root_object)
    root_object.scale=(width_scale,wheelbase/2.8,height_scale)
    display_roots.append(root_object)
    bpy.ops.object.select_all(action='DESELECT')
    for obj in collection.objects:obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(out/(name+'-coachwork.glb')),use_selection=True,export_format='GLB')
for i,obj in enumerate(display_roots):
    obj.location=((i%4-1.5)*4.4,(i//4-.5)*8,0)
bpy.ops.object.select_all(action='DESELECT')
(assets/'cabins.json').write_text(json.dumps(fleet,separators=(',',':'))+'\n',encoding='utf-8')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(out/'fleet-authoring.blend'))
