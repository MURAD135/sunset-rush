import * as THREE from 'three';
import {plantCoast,strand,clouds} from './coastal-art.js';
import {mapGround} from './terrain-material.js';
import {addFerry,buildLandscape} from './landscape.js';
import {buildCoastKerbs} from './coast-kerbs.js';
import {addTidalShelves} from './golden-coast-surfaces.js';
import {addHeadland} from './headland.js';
import {addQuayside} from './quayside.js';
import { spatialBatch, instancedBoxes } from './graphics.js';
import { createCoastLife, createWater, addPalmWind, addBoats, addBirds, addBridgeTraffic } from './environment.js';

// Original track layout with locally bundled CC0 coastal scans.
// Static scenery is merged by material; no per-tree / per-window draw calls.
export function buildCoast(group, { radius, width, point, radial, ground=()=>0, terrain, art=false, night=false }) {
  // Preserve the existing trees and town layout independently of shoreline mesh count.
  let seed = 4244491097;
  const random = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
  const batches = new Map(),life=createCoastLife();group.userData.coast=life;
  const mat = (color, {roughness=.8,metalness=0,...options} = {}) => metalness>0 ? new THREE.MeshStandardMaterial({color,roughness,metalness,...options}) : new THREE.MeshLambertMaterial({color,...options});
  const sand = mat('#bba58e'), green = mat('#6d774d'), rock = mat('#786859');
  const red = mat('#df593b', { roughness: .45, metalness: .22 });
  const steel = mat('#654b55'), dark = mat('#253c4d'), cream = mat('#fff0c8');
  const trunk = mat('#9b7150'), leaf = mat('#64744a', { side: THREE.DoubleSide,vertexColors:true });
  const leafLight = mat('#8e9656', { side: THREE.DoubleSide,vertexColors:true });
  addPalmWind(leaf,life);addPalmWind(leafLight,life);
  const matrix = new THREE.Object3D();
  function add(geometry, material, x=0,y=0,z=0, rx=0,ry=0,rz=0) {
    matrix.position.set(x,y,z); matrix.rotation.set(rx,ry,rz); matrix.scale.set(1,1,1); matrix.updateMatrix();
    geometry.applyMatrix4(matrix.matrix);
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push(geometry);
  }
  const box = (w,h,d,m,x,y,z,ry=0) => add(new THREE.BoxGeometry(w,h,d),m,x,y,z,0,ry);
  function beam(a,b,r,m,sides=6) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b), delta = end.clone().sub(start);
    const g = new THREE.CylinderGeometry(r,r,delta.length(),sides);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize())));
    const p = start.add(end).multiplyScalar(.5); add(g,m,p.x,p.y,p.z);
  }
  // A continuous island follows the actual circuit, so scenery never cuts across the driving surface.
  function island(extra,y,material) {
    const N=240,positions=[],indices=[],colors=[],tone=new THREE.Color();
    for(let band=0;band<=7;band++)for(let i=0;i<=N;i++){
      const t=i/N*Math.PI*2,u=band/7,wave=Math.sin(t*9+.8)*.55+Math.sin(t*21)*.26+Math.sin(t*37)*.19;
      const r=(radial(t)+width/2+extra+wave*extra*.28)*u;
      const elevation=u>.85?wave*.15:0;
      positions.push(Math.cos(t)*r,y+elevation,Math.sin(t)*r);
      tone.setScalar(.76+.16*wave+.08*Math.sin(t*31+u*8));colors.push(tone.r,tone.g,tone.b);
      if(band&&i){const n=band*(N+1)+i;indices.push(n-1,n,n-N-1,n-1,n-N-1,n-N-2);}
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();
    const m=material===green?terrain.grass.clone():material.clone();m.vertexColors=true;m.side=THREE.DoubleSide;
    if(material===green)mapGround(g,15);
    if(art&&material===sand){mapGround(g,7);m.map=strand();}
    add(g,m);
  }
  island(31,-.65,sand);island(15,-.26,green);
  const promenade=[];
  for(const angle of [.045,.29,2.87,3.16]){
    const [x,z,heading]=point(angle,-width/2-12);
    promenade.push([x,ground(x,z)-.08,z,heading+Math.PI/2,.92]);
  }
  addQuayside(group,promenade,night,art);
  if(art)plantCoast(group,point,width,ground);
  const waterMaterial=createWater(life,art?clouds():null);
  const water=new THREE.Mesh(new THREE.PlaneGeometry(5000,5000),waterMaterial);water.rotation.x=-Math.PI/2;water.position.y=-1.1;water.renderOrder=2;group.add(water);
  group.userData.water=waterMaterial;
  addTidalShelves(group,point,width,ground);
  buildCoastKerbs(group,width,point,ground,terrain.cliff);
  function palm(x,z,h,angle) {
    const leanX=Math.cos(angle)*h*.12, leanZ=Math.sin(angle)*h*.12;
    beam([x,0,z],[x+leanX,h,z+leanZ],.22,trunk,7);
    const crown=[x+leanX,h,z+leanZ];
    for(let j=0;j<10;j++){
      const a=angle+j*2.40,len=3.4+random()*1.9,positions=[],weights=[],indices=[],colors=[];
      const at=(u,side,drop)=>[crown[0]+Math.cos(a)*u*len+Math.sin(a)*side,crown[1]+Math.sin(u*Math.PI)*1.15-u*u*1.6+drop,crown[2]+Math.sin(a)*u*len-Math.cos(a)*side];
      const vertex=(p,w)=>{positions.push(...p);weights.push(w);const light=.48+.47*Math.sqrt(w);colors.push(light,light*.94,light*(.80-w*.2));return weights.length-1;};
      for(let k=0;k<16;k++){
        const u=k/17,v=(k+1)/17,half=.07+.78*Math.sin(Math.PI*(u+.04))**.65;
        for(const sign of [-1,1]){
          const n=vertex(at(u,0,0),u*u);vertex(at(v,.025*sign,0),v*v);
          vertex(at(Math.min(1,u+.13),sign*half,-half*.54),u*u+.08);
          vertex(at(Math.min(1,u+.10),sign*half*.8,-half*.36),u*u+.08);
          indices.push(n,n+1,n+2,n,n+2,n+3);
        }
      }
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setAttribute('windWeight',new THREE.Float32BufferAttribute(weights,1));g.setIndex(indices);g.computeVertexNormals();add(g,j%3?leaf:leafLight);
    }
  }
  for(let i=0;i<66;i++) {
    const t=i/66*Math.PI*2+.015, side=i%3===0?-1:1;
    const p=point(t,side*(width/2+9+random()*6)),h=7+random()*5,a=random()*6.28;
    if(!art||i%3===1)palm(p[0],p[1],h,a);else for(let j=0;j<10;j++)random();
  }
  // Island hills and cypress clusters on the infield.
  addHeadland(group,terrain.cliff);
  // Suspension bridge is a distant landmark over the bay, not an invisible obstacle on the circuit.
  const bridge=new THREE.Group();bridge.position.set(100,0,440);bridge.rotation.y=-.34;group.add(bridge);addBridgeTraffic(bridge,life);
  // Build in a local frame then rotate all bridge geometry together.
  const before=new Map([...batches].map(([m,list])=>[m,list.length]));
  box(20,1.8,520,dark,0,10,0);box(22,.6,520,red,0,8.6,0);
  for(const end of [-1,1]){
    // Anchor the landward spans on stepped concrete abutments and rock.
    for(const span of [206,248]){
      box(19,12,3,steel,0,3,span*end);
      box(23,2.8,5.5,rock,0,8.3,span*end);
    }
    const shoulder=new THREE.SphereGeometry(1,24,12);
    shoulder.scale(53,13,74);
    if(art){
      const p=shoulder.attributes.position;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),z=p.getZ(i);
        p.setY(i,p.getY(i)+1.5*Math.sin(x*.21)*Math.cos(z*.12)+.55*Math.sin(z*.75+x*.27));
      }
      shoulder.computeVertexNormals();mapGround(shoulder,8);
    }
    const footing=art?terrain.cliff.clone():rock;
    if(art){footing.color.setHex(0x918371);footing.envMapIntensity=.25;}
    add(shoulder,footing,0,-4,end*296);
    box(20,1.1,26,dark,0,9.5,end*272);
  }
  for(const z of [-150,150]) {
    for(const x of [-12,12]) {box(3.2,74,4.4,red,x,29,z);box(6,5,9,rock,x,-3,z);}
    for(const y of [19,42,63]) box(27,2.8,3.6,red,0,y,z);
    beam([-10,44,z],[10,61,z],.24,red);beam([10,44,z],[-10,61,z],.24,red);
    for(const x of [-12,12])box(.5,70,.8,cream,x-.6,29,z-2.3);
  }
  for(const side of [-1,1]) {
    box(.5,2.2,520,red,side*10.8,11.5,0);
    for(let z=-250;z<250;z+=8) {
      const cableY=t=>Math.abs(t)<=150?24+40*(t/150)**2:64-(Math.abs(t)-150)*.48;
      beam([side*12,cableY(z),z],[side*12,cableY(z+8),z+8],.32,red);
      beam([side*12,11,z],[side*12,cableY(z),z],.09,steel,5);
    }
  }
  const transform=new THREE.Matrix4().makeRotationY(-.34);transform.setPosition(100,0,440);
  for(const [m,list] of batches) for(let i=before.get(m)||0;i<list.length;i++)list[i].applyMatrix4(transform);
  // Stylized peninsula skyline, with baked windows instead of individual lit meshes.
  const canvas=document.createElement('canvas');canvas.width=64;canvas.height=128;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#788993';ctx.fillRect(0,0,64,128);
  for(let x=5;x<64;x+=12)for(let y=5;y<128;y+=14){ctx.fillStyle=random()>.45?'#edcda0':'#405f72';ctx.fillRect(x,y,5,8);}
  const texture=new THREE.CanvasTexture(canvas);texture.encoding=THREE.sRGBEncoding;
  const building=mat('#ffffff',{map:texture});
  const buildings=[];
  for(let i=0;i<65;i++) {
    const x=-210-random()*310,z=260+random()*220,h=12+random()*64;
    buildings.push({w:10+random()*16,h,d:10+random()*18,x,y:h/2-1,z});
  }
  instancedBoxes(group,building,buildings);
  const boatPositions=[];
  for(let i=0;i<7;i++)boatPositions.push({x:300+random()*250,z:-240+random()*520});
  addBoats(group,boatPositions,life);addBirds(group,life);
  // Layered, eroded headlands anchor both ends of the bridge in the bay.
  const cliffs=terrain.cliff.clone();cliffs.vertexColors=true;
  for(const [cx,cz,rx,rz,height] of [[135,710,240,100,94],[70,235,54,43,28],[-340,360,200,75,62],[-390,740,430,135,125],[560,-330,185,83,61]]){
    const pos=[],rgb=[],idx=[],N=64,B=15;
    for(let b=0;b<=B;b++)for(let i=0;i<=N;i++){
      const u=b/B,t=i/N*Math.PI*2,w=1+.085*Math.cos(t*5)+.032*Math.sin(t*13);
      const x=Math.cos(t)*u*w,z=Math.sin(t)*u*w;
      const ridge=(1-u*u)*(.72+.12*Math.sin(x*12+z*4)+.11*Math.sin(z*9-x*6))+.032*Math.sin(x*47+z*17)*Math.sin(u*Math.PI);
      const h=height*ridge;
      pos.push(x*rx,h-2.2,z*rz);
      const c=new THREE.Color().setHSL(.065+.028*(1-u),.16+.18*u,.20+.15*u+.06*Math.sin(t*11+u*28));rgb.push(c.r,c.g,c.b);
      if(b&&i){const n=b*(N+1)+i;idx.push(n,n-1,n-N-1,n-N-1,n-1,n-N-2);}
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));geo.setIndex(idx);geo.computeVertexNormals();mapGround(geo,13);add(geo,cliffs,cx,0,cz);
  }
  // Start/finish gantry and checkered line aligned with the actual circuit tangent.
  const start=point(0), finishMaterial=new THREE.MeshBasicMaterial({color:'#f5ecdb'});
  for(let j=0;j<2;j++)for(let i=0;i<22;i++)if((i+j)%2===0)box(width/22,.018,.8,finishMaterial,start[0]-width/2+(i+.5)*width/22,art?.084:.064,j*.8-.4);
  for(const side of [-1,1])box(.7,9.5,.9,dark,start[0]+side*(width/2+1.6),4.75,2);
  box(width+4,1.5,1,dark,start[0],9.5,2);
  const sign=document.createElement('canvas');sign.width=1024;sign.height=128;
  const sx=sign.getContext('2d');sx.fillStyle='#142a36';sx.fillRect(0,0,1024,128);sx.fillStyle='#ffbe70';sx.font='italic 900 65px sans-serif';sx.textAlign='center';sx.fillText('SUNSET  /  RUSH',512,86);
  if(art){
    sx.fillStyle='#0b202c';sx.fillRect(0,0,1024,128);
    for(const x of [0,840])for(let i=0;i<7;i++){
      sx.fillStyle=i%2?'#fa5c32':'#ffba55';sx.setTransform(1,0,-.36,1,x+38+i*23,0);sx.fillRect(0,0,14,128);
    }
    sx.resetTransform();sx.font='italic 900 60px Arial';sx.fillStyle='#fff6e4';sx.fillText('GOLDEN COAST',512,85);
  }
  const signTex=new THREE.CanvasTexture(sign);signTex.encoding=THREE.sRGBEncoding;
  const signMesh=new THREE.Mesh(new THREE.PlaneGeometry(width+2,1.8),new THREE.MeshBasicMaterial({map:signTex,side:THREE.DoubleSide}));signMesh.position.set(start[0],9.5,1.45);signMesh.rotation.y=Math.PI;group.add(signMesh);
  const shore={pine:[],bluff:[],terminal:[],agave:[]};
  for(const [a,offset,type,scale] of [[.14,-22,'pine',1.28],[.20,-28,'pine',.96],[.27,26,'bluff',1.4],[.4,29,'bluff',1.1],[2.42,26,'bluff',2.2],[2.51,28,'bluff',1.7],[4.45,-24,'pine',1.35],[4.52,-27,'pine',1.13],[5.62,29,'bluff',1.9]]){
    const [x,z,angle]=point(a,Math.sign(offset)*width/2+offset);
    shore[type].push([x,ground(x,z)-.28,z,angle,scale]);
  }
  for(const a of [.125,.51,2.75]){
    const [x,z,heading]=point(a,-width/2-28);
    shore.terminal.push([x,ground(x,z),z,heading+Math.PI/2,1.14]);
    for(const k of [-2,-1,0,1,2]){
      const [px,pz,yaw]=point(a+k*.021,-width/2-17);
      shore.agave.push([px,ground(px,pz),pz,yaw+k,1.03]);
    }
  }
  buildLandscape(group,shore,terrain.cliff,night);
  const [fx,fz,heading]=point(.21,width/2+67);
  addFerry(group,life,fx,water.position.y,fz,heading+.17,night);
  // Painted grid boxes follow the tangent, leaving the asphalt visible inside.
  for(let row=0;row<5;row++)for(const side of [-1,1]){
    const angle=-(8+row*9+(side>0?4:0))/radial(0),q=point(angle,side*width*.22);
    box(2.9,.012,.13,finishMaterial,q[0],.054+ground(q[0],q[1]),q[1],q[2]);
    for(const edge of [-1,1]){
      const x=q[0]+edge*1.4*Math.cos(q[2])-.63*Math.sin(q[2]);
      const z=q[1]-edge*1.4*Math.sin(q[2])-.63*Math.cos(q[2]);
      box(.12,.012,1.38,finishMaterial,x,.054+ground(x,z),z,q[2]);
    }
  }
  // Warm roadside lamps and direction chevrons.
  for(let i=0;i<30;i++) {
    const t=i/30*Math.PI*2,p=point(t,width/2+5);
    beam([p[0],0,p[1]],[p[0],7+ground(p[0],p[1]),p[1]],.11,dark);
    box(1.7,.15,.65,cream,p[0],7+ground(p[0],p[1]),p[1]);
  }
  // Local roadside detail remains outside the analytical collision boundaries.
  const signs=document.createElement('canvas');signs.width=128;signs.height=64;
  const cx=signs.getContext('2d');cx.fillStyle='#193743';cx.fillRect(0,0,128,64);cx.fillStyle='#ffd78d';
  for(let j=0;j<3;j++){const x=12+j*40;cx.beginPath();cx.moveTo(x,9);cx.lineTo(x+14,9);cx.lineTo(x+32,32);cx.lineTo(x+14,55);cx.lineTo(x,55);cx.lineTo(x+18,32);cx.fill();}
  const chevronTexture=new THREE.CanvasTexture(signs);chevronTexture.encoding=THREE.sRGBEncoding;
  const chevronMaterial=new THREE.MeshBasicMaterial({map:chevronTexture,side:THREE.DoubleSide});
  for(let i=0;i<12;i++){
    const p=point((i+.35)/12*Math.PI*2,width/2+6);
    add(new THREE.PlaneGeometry(3.2,1.6),chevronMaterial,p[0],1.9+ground(p[0],p[1]),p[1],0,p[2]+Math.PI);
    beam([p[0],0,p[1]],[p[0],1.3+ground(p[0],p[1]),p[1]],.075,steel);
  }
  const posts=[];
  for(let i=0;i<72;i++){const p=point(i/72*Math.PI*2,width/2+4.8);posts.push({x:p[0],y:.65+ground(p[0],p[1]),z:p[1],w:.16,h:1.3,d:.16});}
  instancedBoxes(group,cream,posts,160);
  // Wave-cut rocks collect in small coves rather than a uniform roadside ring.
  for(let c=0;c<14;c++){
    const t=(c+.4)*Math.PI/7;
    for(let j=0;j<5;j++){
      const a=t+random()*.044,r=radial(a)+width/2+24+random()*13;
      const stone=new THREE.IcosahedronGeometry(1,0),scale=.45+random()*1.2;
      stone.scale(scale*1.6,scale*.67,scale);add(stone,rock,Math.cos(a)*r,-.73,Math.sin(a)*r,random()*.35,random()*6.28);
    }
  }
  const foamPositions=[],foamIndices=[];
  for(let i=0;i<=256;i++){
    const t=i/256*Math.PI*2,r=radial(t)+width/2+29;
    for(const d of [0,2.8+.7*Math.sin(t*17)])foamPositions.push(Math.cos(t)*(r+d),-1.02,Math.sin(t)*(r+d));
    if(i<256){const n=i*2;foamIndices.push(n,n+2,n+1,n+1,n+2,n+3);}
  }
  const foamGeometry=new THREE.BufferGeometry();foamGeometry.setAttribute('position',new THREE.Float32BufferAttribute(foamPositions,3));foamGeometry.setIndex(foamIndices);foamGeometry.computeVertexNormals();
  const foam=new THREE.Mesh(foamGeometry,new THREE.MeshBasicMaterial({color:'#d2eadb',transparent:true,opacity:.35,depthWrite:false,side:THREE.DoubleSide}));foam.material.onBeforeCompile=shader=>{
    shader.uniforms.surfTime=life.time;shader.uniforms.surfDetail=life.detail;
    shader.vertexShader='varying vec2 surfXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsurfXZ=position.xz;');
    shader.fragmentShader='varying vec2 surfXZ;uniform float surfTime,surfDetail;\n'+shader.fragmentShader.replace('#include <alphamap_fragment>','#include <alphamap_fragment>\nif(surfDetail>.5){float wash=sin(length(surfXZ)*2.1-surfTime*1.9+sin(surfXZ.x*.45)+sin(surfXZ.y*.8));diffuseColor.a*=smoothstep(-.85,.70,wash);}');
  };
  group.add(foam);
  for(const [material, geometries] of batches) spatialBatch(group,material,geometries,{castShadow:![sand,green,cliffs,building].includes(material)});
  return { water:waterMaterial };
}
