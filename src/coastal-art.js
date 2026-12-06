import * as T from 'three';
import {surfaceTexture} from './terrain-material.js';
import tree from './assets/island_tree_01.webp?inline';
import shrubs from './assets/wild_rooibos_bush.webp?inline';
import flowers from './assets/sea-shrub.png?inline';
import sky from './assets/coastal-clouds.jpg?inline';
import sand from './assets/coast-strand.jpg?inline';
import stucco from './assets/coast-stucco.jpg?inline';

export const preview=['#dynamic','#dynamic-lab'].includes(globalThis.location?.hash);
export const clouds=()=>surfaceTexture(sky,true);
export const strand=()=>surfaceTexture(sand,true);
export function weatherStone(geo,mat){
 const p=geo.attributes.position,n=geo.attributes.normal,uv=[];
 for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
   uv.push((Math.abs(n.getX(i))>.6?z:x)/3,(Math.abs(n.getY(i))>.6?z:y)/3);
 }
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 mat.map=surfaceTexture(stucco,true);mat.bumpMap=mat.map;mat.bumpScale=.035;
 mat.envMapIntensity=.32;
}
export function plantCoast(group,point,width,ground){
 let seed=813;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 function grove(url,count,kind){
   const m=new T.MeshBasicMaterial({map:surfaceTexture(url,true),side:T.DoubleSide,alphaTest:.43});
   m.map.anisotropy=4;
   if(kind===1)m.onBeforeCompile=shader=>{
     shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
       diffuseColor.rgb=diffuseColor.rgb*vec3(.78,1.,.55)+vec3(.024,.04,.009);`);
   };
   const vertices=[],uv=[],shade=[],indices=[];
   for(let i=0;i<count;i++){
     const t=(i+random())*6.283185/count;
     const side=kind===0?(i%7===0?1:-1):i%2?1:-1;
     if(kind===0&&side===1&&(t<.65||t>5.89))continue;
     const distance=kind===0?9+random()*(side===1?12:32):5.8+random()*9;
     const radiusScale=1/Math.max(.65,Math.abs(Math.cos(point(t)[2]+t)));
     const [x,z,angle]=point(t,side*(width*.5+distance)*radiusScale);
     const h=kind===0?6+random()*10:kind===1?.6+random()*1.55:.42+random()*.6;
     const w=h*(kind===2?6.3:kind===1?1.45:.86+random()*.36);
     const y=ground(x,z)*Math.max(0,(24-distance)/20)-.28*Math.min(1,(distance-4)/20)-h*.105;
     const tint=(kind===1?2.1:1.65)*(.67+random()*.52);
     const rect=kind===0?[0,0,1,1]:kind===1?[.075,.177,.93,.812]:[0,.425,1,.575];
     for(let face=0;face<3;face++){
       const a=angle+face*Math.PI/3+i*.73,dx=Math.cos(a)*w*.5,dz=Math.sin(a)*w*.5,b=vertices.length/3;
       for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
         vertices.push(x+(2*u-1)*dx,y+v*h,z+(2*u-1)*dz);
         uv.push(rect[u*2],rect[1+v*2]);
         const k=tint*(v?1.45:.42);shade.push(k,k*1.12,k*.87);
       }
       indices.push(b,b+1,b+2,b,b+2,b+3);
     }
   }
   const g=new T.BufferGeometry();g.setIndex(indices);m.vertexColors=true;
   for(const [key,data,len] of [['position',vertices,3],['uv',uv,2],['color',shade,3]])g.setAttribute(key,new T.Float32BufferAttribute(data,len));
   const mesh=new T.Mesh(g,m);mesh.castShadow=kind!==2;
   mesh.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:m.map,alphaTest:.5,side:T.DoubleSide});
   group.add(mesh);
 }
 grove(tree,158,0);grove(shrubs,570,1);grove(flowers,480,2);
}
