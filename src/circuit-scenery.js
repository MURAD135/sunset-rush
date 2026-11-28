import * as T from 'three';
import {instancedBoxes} from './graphics.js';
const districts=['paddock','marina','town','forest','town','forest','quarry','marina','quarry','paddock'];
export function addCircuitLandmarks(group,id,width,point){
 const district=districts[id],stone=[],trim=[];
 const base=new T.MeshLambertMaterial({color:district==='forest'?0x5a4538:district==='quarry'?0x8b7054:0x536777});
 const accent=new T.MeshLambertMaterial({color:district==='forest'?0x45573e:district==='quarry'?0xcb853f:0xe7c490});
 const put=(list,x,y,z,w,h,d)=>list.push({x,y,z,w,h,d});
 for(let i=0;i<28;i++){
   const a=(i+.5)/28*Math.PI*2,p=point(a,width/2+26+6*Math.sin(i*7+id));
   const [x,z]=p,h=4+(i*7+id)%11;
   if(district==='town'){
     put(stone,x,h/2,z,8,h,7);put(trim,x,h+.15,z,8.4,.3,7.4);
     for(let y=1.4;y<h-.4;y+=2.1)for(let n=-1;n<=1;n++)put(trim,x+n*2.1,y,z-3.52,1.35,.7,.12);
   }else if(district==='marina'){
     put(stone,x,4,z,.48,8,.48);put(trim,x+2.1,7.7,z,4.5,.35,.35);
     put(stone,x+4.2,6.3,z,.07,2.8,.07);put(trim,x,1,z+3,5,2,2);
   }else if(district==='forest'){
     put(stone,x,h*.35,z,.48,h*.7,.48);
     for(let j=0;j<3;j++){const crown=new T.Mesh(new T.ConeGeometry((3-j*.6),h*.65,9),accent);crown.position.set(x,h*(.47+j*.18),z);group.add(crown);}
   }else if(district==='quarry'){
     for(let j=0;j<3;j++)put(stone,x+j*1.6,1.3*j+.65,z,8-j,1.3,9-j);
     if(i%3===0)put(trim,x,5,z,5,.65,.7);
   }else{
     put(stone,x,1.15,z,8,2.3,5);put(trim,x,2.5,z,9,.4,5.8);
   }
 }
 instancedBoxes(group,base,stone);if(trim.length)instancedBoxes(group,accent,trim);
}
