import * as T from 'three';
import {addFerry,buildLandscape} from './landscape.js';
import {addQuayside} from './quayside.js';
import {createCoastLife,createWater} from './environment.js';
import {instancedBoxes} from './graphics.js';

// The same lots define the marina street plan, collision boundaries and map.
const blocksX=7,blocksZ=6,pitchX=66,pitchZ=54;
const edgeX=blocksX*pitchX/2,edgeZ=blocksZ*pitchZ/2;
export const harbourSpawn=[-pitchX,-pitchZ,Math.PI/2];
// Shuttle routes follow the street grid. Each corner has a circular turning
// radius and arc-length parameterization so traffic keeps its road speed.
// Limit speed for a leader, and yield to traffic approaching from the right.
function laneSpeed(self,other,limit){
  const sn=Math.sin(self.heading),cs=Math.cos(self.heading),dx=other.x-self.x,dz=other.z-self.z;
  const ahead=dx*sn+dz*cs,right=dx*cs-dz*sn;
  if(ahead>0&&ahead<20&&Math.abs(right)<2.4)return Math.min(limit,Math.max(0,(ahead-5)*.7));
  if(right<1||right>22||ahead<1||ahead>22||other.speed<.6)return limit;
  const across=Math.sin(other.heading-self.heading)*other.speed;
  if(across>=-.65)return limit;
  const eta=right/-across,arrival=ahead/Math.max(2,self.speed);
  return eta<3&&Math.abs(eta-arrival)<1.4?Math.min(limit,Math.max(0,(ahead-5)*.4)):limit;
}
export function harbourTraffic(){
  const make=(x,z,w,d,offset,speed)=>{
    const r=5,s=w-2*r,t=d-2*r,a=r*Math.PI/2;
    const lengths=[s,a,t,a,s,a,t,a],loop=2*(s+t)+4*a;
    let distance=offset;
    return {x:0,z:0,heading:0,speed:0,height:0,update(dt,player,neighbors=[]){
      let target=laneSpeed(this,player,speed);
      for(const other of neighbors)if(other!==this)target=laneSpeed(this,other,target);
      this.speed+=Math.max(-6*dt,Math.min(2*dt,target-this.speed));distance=(distance+this.speed*dt)%loop;
      let u=distance,i=0;while(i<7&&u>=lengths[i])u-=lengths[i++];
      const corners=[[x+w-r,z+r],[x+w-r,z+d-r],[x+r,z+d-r],[x+r,z+r]];
      if(i%2){const j=(i-1)/2,angle=(j-1)*Math.PI/2+u/r;
        this.x=corners[j][0]+r*Math.cos(angle);this.z=corners[j][1]+r*Math.sin(angle);this.heading=-angle;
      }else{const j=i/2;
        this.x=[x+r+u,x+w,x+w-r-u,x][j];this.z=[z,z+r+u,z+d,z+d-r-u][j];this.heading=[Math.PI/2,0,-Math.PI/2,Math.PI][j];}
    }};
  };
  return [make(-96,-51,192,102,112,8),make(-96,-51,192,102,368,9),make(-30,3,126,102,38,7),make(-162,-105,126,102,215,8),make(36,-159,126,264,175,11),make(-228,-105,192,210,245,10)];
}
export function harbourLayout(){
  const lots=[];
  for(let row=0;row<blocksZ;row++)for(let col=0;col<blocksX;col++){
    const x=(col+.5)*pitchX-edgeX,z=(row+.5)*pitchZ-edgeZ;
    const w=pitchX-20,d=pitchZ-19;
    const passage=row===2&&(col===2||col===4);
    const footprints=passage?[-1,1].map(side=>({x:x+side*15,z,w:14,d})):null;
    lots.push({x,z,w,d,row,col,footprints});
  }
  return lots;
}
export function constrainHarbour(p,lots){
  const x=p.x,z=p.z;
  p.x=Math.max(-edgeX-8,Math.min(edgeX+8,x));p.z=Math.max(-edgeZ-8,Math.min(edgeZ+8,z));
  for(const lot of lots)for(const b of lot.footprints||[lot]){
    const dx=p.x-b.x,dz=p.z-b.z,ox=b.w/2+1.1-Math.abs(dx),oz=b.d/2+1.1-Math.abs(dz);
    if(ox<=0||oz<=0)continue;
    if(ox<oz)p.x+=(dx<0?-1:1)*ox;else p.z+=(dz<0?-1:1)*oz;
  }
  return p.x!==x||p.z!==z;
}
export function buildHarbour(group,night,roadDetail,asphalt){
  const lots=harbourLayout(),boxes=new Map(),markets=[],sites={pine:[],works:[],terminal:[],agave:[],walkway:[]};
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
  const life=createCoastLife();group.userData.coast=life;
  const water=new T.Mesh(new T.PlaneGeometry(1700,1400).rotateX(-Math.PI/2),createWater(life));
  water.position.y=-1.4;group.add(water);
  for(const side of [-1,1]){
    const quay=side*(edgeZ+9);
    put('slate',0,-.75,quay,2*edgeX+20,1.5,1.8);
    for(let x=-edgeX;x<=edgeX;x+=11){
      put('iron',x,.52,quay,.37,1.04,.37);
      if(x+11<=edgeX)put('iron',x+5.5,.76,quay,11,.08,.08);
    }
    for(let berth=-2;berth<=2;berth++){
      const x=berth*59,z=quay+side*8;
      if(side<0&&berth===-1){
        for(const dx of [-20,0,20])sites.walkway.push([x+dx,.04,quay-2.3,Math.PI,1]);
        addFerry(group,life,x,-1.4,quay-8.6,Math.PI/2,night);
        continue;
      }
      put('sand',x,-.54,z,3,.48,16);
      put('teal',x+4,-.83,z,3.3,.72,7.3);
      put('paving',x+4,-.3,z+.35,2,.73,2.8);
      put('iron',x+4,3,z,.065,6.8,.065);
    }
  }
  for(const {x,z,w,d,col,row,footprints} of lots){
    if(footprints){
      for(const site of footprints){put('paving',site.x,.09,z,site.w,.18,d);sites.works.push([site.x,.18,z,Math.PI/2,1.32]);}
      for(const side of [-1,1])for(let y=-12;y<=12;y+=5)put('stripe',x+side*6,.02,z+y,.15,.023,2.7);
      continue;
    }
    put('paving',x,.10,z,w+1.6,.2,d+1.6);
    if((row===0&&col===2)||(row===3&&col===5)){
      sites.terminal.push([x,.20,z,Math.PI,1.45]);
      for(let i=-2;i<=2;i++)sites.agave.push([x+i*7,.22,z+13,i*.9,.90]);
      continue;
    }
    if(row===0&&col%2===1){
      markets.push([x,.21,z-d*.28,0,1.46],[x,.21,z+d*.28,Math.PI,1.40]);
      continue;
    }
    if(row===2||row===4&&col%2===0){
      for(const side of [-1,1])sites.works.push([x+side*10.3,.2,z,side*Math.PI/2,1.54]);
      sites.pine.push([x-3,.2,z+d/2-2,col*.73,.77]);continue;
    }
    if(row===blocksZ-1){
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
        const outer=cx+side*(bw/2+.07);
        for(let floor=2;floor<height;floor+=2.7)for(let bay=0;bay<3;bay++)
          put('glass',outer,floor,z+face*(2.2+bay*4.1),.13,1.20,1.7);
        put('iron',outer,.99,z+face*9,.16,1.96,2);
        if(row===1)put('teal',outer+side*.9,2.55,z+face*9,2.1,.19,3.3);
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
  buildLandscape(group,sites,null,night);addQuayside(group,markets,night);return lots;
}
export function drawHarbourMap(ctx,p,lots){
  const scale=84/(Math.max(edgeX,edgeZ)+9);ctx.clearRect(0,0,192,192);ctx.save();ctx.translate(96,96);ctx.scale(scale,scale);
  ctx.fillStyle='#868d91';ctx.fillRect(-edgeX-9,-edgeZ-9,2*edgeX+18,2*edgeZ+18);
  ctx.fillStyle='#293642';for(const lot of lots)for(const b of lot.footprints||[lot])ctx.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);
  ctx.translate(p.x,p.z);ctx.rotate(-p.th);ctx.fillStyle='#ffd078';ctx.beginPath();
  ctx.moveTo(0,10);ctx.lineTo(-7,-7);ctx.lineTo(7,-7);ctx.fill();ctx.restore();
}
