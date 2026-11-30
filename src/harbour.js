import * as T from 'three';
import {instancedBoxes} from './graphics.js';

// The same lots define the marina street plan, collision boundaries and map.
const blocksX=5,blocksZ=4,pitchX=66,pitchZ=54;
const edgeX=blocksX*pitchX/2,edgeZ=blocksZ*pitchZ/2;
export const harbourSpawn=[0,-edgeZ,Math.PI/2];
export function harbourLayout(){
  const lots=[];
  for(let row=0;row<blocksZ;row++)for(let col=0;col<blocksX;col++){
    const x=(col+.5)*pitchX-edgeX,z=(row+.5)*pitchZ-edgeZ;
    lots.push({x,z,w:pitchX-20,d:pitchZ-19,row,col});
  }
  return lots;
}
export function constrainHarbour(p,lots){
  const x=p.x,z=p.z;
  p.x=Math.max(-edgeX-8,Math.min(edgeX+8,x));p.z=Math.max(-edgeZ-8,Math.min(edgeZ+8,z));
  for(const b of lots){
    const dx=p.x-b.x,dz=p.z-b.z,ox=b.w/2+1.1-Math.abs(dx),oz=b.d/2+1.1-Math.abs(dz);
    if(ox<=0||oz<=0)continue;
    if(ox<oz)p.x+=(dx<0?-1:1)*ox;else p.z+=(dz<0?-1:1)*oz;
  }
  return p.x!==x||p.z!==z;
}
export function buildHarbour(group,night,roadDetail,asphalt){
  const lots=harbourLayout(),boxes=new Map();
  const palette={paving:0x989286,brick:0x9e6554,sand:0xc9b388,slate:0x586273,
    iron:0x334451,roof:0x526677,glass:night?0xffce89:0x73919c,stripe:0xe9dfbf,crane:0xca813d,
    cargo:0x7c4842,teal:0x447d79,bulb:0xffdf99};
  function put(material,x,y,z,w,h,d){
    if(!boxes.has(material))boxes.set(material,[]);
    boxes.get(material).push({x,y,z,w,h,d});
  }
  const base=new T.PlaneGeometry(edgeX*2+20,edgeZ*2+20).rotateX(-Math.PI/2);
  const uv=base.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*24,uv.getY(i)*19);
  const road=new T.Mesh(base,new T.MeshStandardMaterial({color:0x625f60,map:asphalt,roughness:.86,metalness:.06}));
  road.receiveShadow=true;road.userData.road=true;roadDetail(road);group.add(road);
  const water=new T.Mesh(new T.PlaneGeometry(1700,1400).rotateX(-Math.PI/2),
    new T.MeshStandardMaterial({color:0x315e6c,roughness:.29,metalness:.36}));
  water.position.y=-1.4;group.add(water);
  for(const {x,z,w,d,col,row} of lots){
    put('paving',x,.10,z,w+1.6,.2,d+1.6);
    if(row===3){
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
        const levels=1+(col+i+j+4)%2,cx=x+i*12,cz=z+j*7,h=2.65*levels;
        put((i+j+col)%2?'cargo':'teal',cx,.2+h/2,cz,10.8,h,4.3);
        for(let k=-4;k<=4;k++)put('iron',cx+k,.2+h/2,cz-2.16,.075,h-.2,.09);
      }
      put('crane',x-17,9,z,1.4,18,1.4);put('crane',x+17,9,z,1.4,18,1.4);
      put('crane',x,18,z,38,1.3,1.5);put('iron',x+6,14.5,z,.13,6,.13);
      continue;
    }
    const height=5+((col*3+row*7)%5)*2.2,mat=['brick','sand','slate'][(col+row)%3];
    for(const side of [-1,1]){
      const cx=x+side*w*.245,bw=w*.47;
      put(mat,cx,.2+height/2,z,bw,height,d-1.3);
      put('roof',cx,height+.45,z,bw+1,.58,d-.4);
      put('iron',cx+2,height+1.1,z-3,3.8,1.2,2.4);
      for(const face of [-1,1]){
        const fz=z+face*(d-.95)/2;
        for(let floor=2;floor<height;floor+=2.7)for(let win=-2;win<=2;win++)
          put('glass',cx+win*3.35,floor,fz,2,1.24,.12);
        put('iron',cx,3.25,fz+face*.53,bw-.7,.22,1.15);
      }
    }
    put('iron',x-w/2-.4,3.2,z-d/2-.5,.16,6.4,.16);
    put('bulb',x-w/2-.7,6.4,z-d/2-.5,1.25,.18,.46);
  }
  for(let row=0;row<=blocksZ;row++)for(let col=0;col<=blocksX;col++){
    const x=col*pitchX-edgeX,z=row*pitchZ-edgeZ;
    if(col<blocksX)for(let d=15;d<pitchX-10;d+=8)put('stripe',x+d,.018,z,3.2,.025,.14);
    if(row<blocksZ)for(let d=14;d<pitchZ-10;d+=8)put('stripe',x,.018,z+d,.14,.025,3.2);
    if(row<blocksZ&&col>0&&col<blocksX)for(let n=-3;n<=3;n++)put('stripe',x+n*1.65,.02,z+11,.83,.025,2.5);
  }
  for(const [key,items] of boxes){
    const lit=key==='bulb'||(key==='glass'&&night);
    const mat=new T.MeshStandardMaterial({color:palette[key],roughness:key==='glass'?.24:.78,
      metalness:['iron','roof','glass'].includes(key)?.36:.04,emissive:lit?palette[key]:0,emissiveIntensity:lit?.55:0});
    const before=group.children.length;instancedBoxes(group,mat,items,120);
    for(const mesh of group.children.slice(before)){mesh.castShadow=!['stripe','glass','bulb'].includes(key);mesh.receiveShadow=true;}
  }
  return lots;
}
export function drawHarbourMap(ctx,p,lots){
  const scale=.49;ctx.clearRect(0,0,192,192);ctx.save();ctx.translate(96,96);ctx.scale(scale,scale);
  ctx.fillStyle='#868d91';ctx.fillRect(-edgeX-9,-edgeZ-9,2*edgeX+18,2*edgeZ+18);
  ctx.fillStyle='#293642';for(const b of lots)ctx.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);
  ctx.translate(p.x,p.z);ctx.rotate(-p.th);ctx.fillStyle='#ffd078';ctx.beginPath();
  ctx.moveTo(0,10);ctx.lineTo(-7,-7);ctx.lineTo(7,-7);ctx.fill();ctx.restore();
}
