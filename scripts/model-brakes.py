"""Generate the drilled road-car rotor and its simplified exchange mesh in Blender."""
from pathlib import Path
import json
import math
import bpy
import bmesh

root = Path(__file__).resolve().parents[1]
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

def rotor(name, sectors, drilled):
    verts, faces, lookup = [], [], {}
    def vertex(x, radius, theta):
        point = (x, radius * math.cos(theta), radius * math.sin(theta))
        key = tuple(round(v, 6) for v in point)
        if key not in lookup:
            lookup[key] = len(verts)
            verts.append(point)
        return lookup[key]

    radii = [.086, .154, .188, .219, .25]
    for band, (inner, outer) in enumerate(zip(radii, radii[1:])):
        for sector in range(sectors):
            step = 2 * math.pi / sectors
            angle = step * sector
            perimeter = [(inner,0), (inner,.5), (inner,1), ((inner+outer)/2,1),
                         (outer,1), (outer,.5), (outer,0), ((inner+outer)/2,0)]
            front, back = [[vertex(x,r,angle+t*step) for r,t in perimeter] for x in [.012,-.012]]
            def bridge(a,b,i):
                j=(i+1)%len(a)
                faces.append((a[i],a[j],b[j],b[i]))
            if drilled and band and (sector+band)%3==0:
                hole = []
                for x in [.012,-.012]:
                    ring = []
                    for r,t in perimeter:
                        dr = (r-(inner+outer)*.5)/((outer-inner)*.5)
                        dt = (t-.5)*2
                        length = math.hypot(dr,dt)
                        ring.append(vertex(x, (inner+outer)*.5+.006*dr/length,
                                           angle+.5*step+.006*dt/(length*(inner+outer)*.5)))
                    hole.append(ring)
                for i in range(8):
                    bridge(front,hole[0],i)
                    bridge(back,hole[1],i)
                    bridge(hole[0],hole[1],i)
            else:
                faces.extend([front,back])
            for i in ([0,1] if band==0 else [4,5] if band==len(radii)-2 else []):
                bridge(front,back,i)
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    mesh.calc_loop_triangles()
    return {'p':[round(c*10000) for v in mesh.vertices for c in v.co],
            'i':[i for tri in mesh.loop_triangles for i in tri.vertices]}

high=rotor('Drilled rotor',48,True)
low=rotor('Solid rotor LOD',16,False)
(root/'src/assets/brakes.json').write_text(json.dumps({'high':high,'low':low},separators=(',',':'))+'\n',encoding='utf-8')
print('Rotor triangles',len(high['i'])//3,len(low['i'])//3)
