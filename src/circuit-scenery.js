import * as T from 'three';
import {mapGround} from './terrain-material.js';
import {instancedBoxes} from './graphics.js';
import {buildLandscape} from './landscape.js';
const districts=['paddock','marina','town','forest','town','forest','quarry','marina','quarry','paddock'];
function addRidge(group,id,point,width,terrain){
 const pos=[],rgb=[],indices=[],steps=192,high=[2,3,5,6,8,9].includes(id);
 const bands=Array.from({length:25},(_,i)=>i/24),soil=new T.Color(),stone=new T.Color(0x797c72).convertSRGBToLinear(),scrub=new T.Color(0x647054).convertSRGBToLinear(),white=new T.Color(0xffffff);
 for(let i=0;i<=steps;i++){
   const a=(i%steps)*Math.PI*2/steps;
   for(let j=0;j<bands.length;j++){
     const t=bands[j],fold=.49+.22*Math.cos(5*a+id)+.16*Math.sin(9*a+t*2)+.09*Math.cos(21*a-t*4)+.04*Math.sin(55*a+t*8);
     const [x,z]=point(a,width/2+76+t*(high?240:285)+t*11*Math.sin(12*a+id));
     const gully=Math.abs(Math.sin(37*a+8*t+1.3*Math.sin(11*a-t*14)));
     const h=(Math.max(.08,fold)*(high?140:45)+(high?9:4)*gully)*Math.sin(t*Math.PI)**1.35;
     pos.push(x,h-.38,z);soil.copy(scrub).lerp(stone,Math.min(1,h/45+.14*Math.cos(23*a+j))).lerp(white,.56).multiplyScalar(.74+.26*gully);
     rgb.push(soil.r,soil.g,soil.b);
     if(i&&j){const n=i*bands.length+j,l=bands.length;indices.push(n-l-1,n,n-l,n-l-1,n-1,n);}
   }
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.setIndex(indices);geo.computeVertexNormals();
 const ridgeMat=terrain.cliff.clone();ridgeMat.vertexColors=true;
 const ridge=new T.Mesh(mapGround(geo,16),ridgeMat);ridge.receiveShadow=true;group.add(ridge);
}
export function addCircuitLandmarks(group,id,width,point,ground,terrain,night){
 const sites={pine:[],works:[],bluff:[],terminal:[],agave:[]};
 const district=districts[id],stone=[],trim=[];
 const base=new T.MeshLambertMaterial({color:district==='forest'?0x5a4538:district==='quarry'?0x8b7054:0x536777});
 const accent=new T.MeshLambertMaterial({color:district==='forest'?0x45573e:district==='quarry'?0xcb853f:0xe7c490});
 const put=(list,x,y,z,w,h,d)=>list.push({x,y,z,w,h,d});
 for(let i=0;i<28;i++){
   const a=(i+.5)/28*Math.PI*2,p=point(a,width/2+26+6*Math.sin(i*7+id));
   const [x,z]=p,h=4+(i*7+id)%11;
   const nature=district==='forest'||district==='quarry';
   if(nature||i%3===0){
     const side=i%2===0?1:-1,offset=side*(width/2+18+4*Math.sin(i+id));
     const [sx,sz,heading]=point(a,offset);
     const name=nature?(district==='forest'?(i%4?'pine':'bluff'):(i%6?'bluff':'pine')):((district==='town'||district==='marina')&&i%6===0?'terminal':'works');
     if(name==='terminal')for(const k of [-1,1])sites.agave.push([sx+k*9*Math.sin(heading),ground(sx,sz),sz+k*9*Math.cos(heading),i+k,.96]);
     sites[name].push([sx,ground(sx,sz)-.12,sz,heading+Math.PI*.5+(nature?i*.19:0),name==='bluff'?1.4+(i%3)*.42:.88+(i%5)*.12]);
     continue;
   }
   if(district==='town'){
     put(stone,x,h/2,z,8,h,7);put(trim,x,h+.15,z,8.4,.3,7.4);
     for(let y=1.4;y<h-.4;y+=2.1)for(let n=-1;n<=1;n++)put(trim,x+n*2.1,y,z-3.52,1.35,.7,.12);
   }else if(district==='marina'){
     put(stone,x,4,z,.48,8,.48);put(trim,x+2.1,7.7,z,4.5,.35,.35);
     put(stone,x+4.2,6.3,z,.07,2.8,.07);put(trim,x,1,z+3,5,2,2);

   }else{
     put(stone,x,1.15,z,8,2.3,5);put(trim,x,2.5,z,9,.4,5.8);
   }
 }
 for(let i=0;i<34;i++){
   const a=i*2.39996+id*.24,offset=width/2+42+17*Math.cos(i*.83);
   const [x,z]=point(a,offset);
   sites.pine.push([x,ground(x,z)-.1,z,a,.78+(i%6)*.13]);
 }
 addRidge(group,id,point,width,terrain);
 buildLandscape(group,sites,terrain.cliff,night);
 if(stone.length)instancedBoxes(group,base,stone);if(trim.length)instancedBoxes(group,accent,trim);
}
