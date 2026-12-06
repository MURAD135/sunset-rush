"""Fit the GT cooling grille and segmented light bar against the adapted body panels."""
import base64
import json
import math
import struct
import zlib
from pathlib import Path
from mathutils.bvhtree import BVHTree

assets=Path(__file__).resolve().parents[1]/'src/assets'
source=json.loads((assets/'gt-coachwork.json').read_text())
vertices=[]
faces=[]
for slot in ['paint','graphite','trim','mechanical']:
    count,width,packed=source[slot]
    raw=zlib.decompress(base64.b64decode(packed))
    start=len(vertices)
    vertices.extend(tuple(a/5000 for a in struct.unpack_from('<hhh',raw,i*13)) for i in range(count))
    code='<'+('H' if width==2 else 'I')*3
    faces.extend(tuple(i+start for i in tri) for tri in struct.iter_unpack(code,raw[count*13:]))
surface=BVHTree.FromPolygons(vertices,faces,all_triangles=True)
parts={}

def strip(slot,side,left,right,lower,upper,depth,steps):
    part=parts.setdefault(slot,{'p':[],'i':[]})
    base=len(part['p'])//3
    for i in range(steps+1):
        x=left+(right-left)*i/steps
        for edge,height in enumerate((lower,upper)):
            y=height(x)
            hit=surface.ray_cast((x,y,side*4),(0,0,-side))[0]
            if hit is None:raise RuntimeError('Fascia sample missed paint')
            z=hit.z+side*(depth if edge else depth*.91)
            part['p'].extend(round(v*10000) for v in (x,y,z))
        if i:
            j=base+i*2
            seq=[j-2,j,j-1,j-1,j,j+1]
            if side<0:seq=[seq[k] for k in (0,2,1,3,5,4)]
            part['i'].extend(seq)

def front_base(x):
    return .265+.035*(abs(x)/.77)**2

def front_top(x):
    return .47-.125*(abs(x)/.77)**5

strip('bezel',1,-.78,.78,lambda x:front_base(x)-.011,lambda x:front_top(x)+.012,.014,64)
strip('inlet',1,-.77,.77,front_base,front_top,.021,64)
for row in [.23,.48,.73]:
    shape=lambda x:front_base(x)+(front_top(x)-front_base(x))*row
    strip('vanes',1,-.746,.746,shape,lambda x:shape(x)+.009,.029,54)
for i in range(-7,8):
    x=i*.093
    strip('vanes',1,x-.004,x+.004,lambda x:front_base(x)+.011,lambda x:front_top(x)-.013,.027,2)

rear=lambda x:.691+.053*(abs(x)/.88)**2
strip('bezel',-1,-.89,.89,lambda x:rear(x)-.027,lambda x:rear(x)+.035,.019,72)
for sign in [-1,1]:
    for j in range(9):
        a=.105+j*.084
        edges=sorted([sign*a,sign*(a+.070)])
        strip('brake',-1,*edges,lambda x:rear(x)-.004,lambda x:rear(x)+.014,.028,5)
(assets/'gt-fascia.json').write_text(json.dumps(parts,separators=(',',':')))
