import * as T from 'three';
import {mapGround} from './terrain-material.js';

export function addHeadland(group,cliff){
  const n=100,rings=36,positions=[],colors=[],indices=[],color=new T.Color();
  function elevation(x,z,r){
    const spine=Math.abs(z+11*Math.sin(x*.047)+7*Math.cos(.081*x));
    const ribs=Math.abs(Math.sin(x*.105+z*.069+Math.sin(z*.094)));
    return -1+(1-r*r)**1.5*(9+29*Math.exp(-spine/23)+6*ribs+
      1.5*Math.sin(x*.25+z*.18)+1.2*Math.cos(z*.35-x*.17));
  }
  for(let j=0;j<=rings;j++)for(let i=0;i<=n;i++){
    const a=i/n*Math.PI*2,r=j/rings,x=r*105*Math.cos(a),z=r*82*Math.sin(a);
    const y=elevation(x,z,r);
    const slope=Math.hypot(elevation(x+1,z,r)-y,elevation(x,z+1,r)-y);
    color.setHex(slope>.91?0xac9880:y>25?0x83825c:0x67734c).convertSRGBToLinear();
    color.multiplyScalar(.83+.17*Math.sin(y*2+.13*x+Math.sin(z*.16)));
    positions.push(x,y,z);colors.push(color.r,color.g,color.b);
    if(j&&i){const k=j*(n+1)+i;indices.push(k,k-1,k-n-1,k-1,k-n-2,k-n-1);}
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();
  const mesh=new T.Mesh(mapGround(geo,12),Object.assign(cliff.clone(),{vertexColors:true}));mesh.receiveShadow=true;group.add(mesh);
}
