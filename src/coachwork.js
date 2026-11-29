import fleet from './assets/fleet.json';
import * as T from 'three';
import panels from './assets/fastback.json';
import {batchCar,correctColors} from './resources.js';

function panelGeometry(data){
  const geo=new T.BufferGeometry(),pos=new Float32Array(data.p.length),uv=new Float32Array(data.p.length/3*2);
  for(let i=0;i<pos.length;i++)pos[i]=data.p[i]/10000;
  for(let i=0;i<pos.length/3;i++){uv[2*i]=pos[3*i]*.45+.5;uv[2*i+1]=pos[3*i+2]*.2+.5;}
  geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('uv',new T.BufferAttribute(uv,2));geo.setIndex(data.i);geo.computeVertexNormals();return geo;
}
// Width, height and length of each body, followed by the greenhouse rake.
const proportions=[
 [1,1,1,0],[1.08,.83,1.01,-.18],[.92,1.13,.86,.25],[1.04,.90,.96,-.08],
 [1.04,.97,1.12,-.16],[.97,1.09,1.03,.28],[1.06,1.03,1.10,-.24],[1,.95,1.06,.19]
];
export function buildFastback(color,opt,reflection,glow,model=0){
 const [width,height,length,rake]=proportions[model];
 const car=new T.Group(),body=new T.Group();car.add(body);
 const paint=new T.MeshPhysicalMaterial({color,metalness:.68,roughness:opt.fin===1?.60:opt.fin===2?.17:.25,clearcoat:opt.fin===1?0:1,clearcoatRoughness:.10,envMap:reflection,envMapIntensity:.72,side:T.DoubleSide});
 const glass=new T.MeshPhysicalMaterial({color:0x152127,metalness:.38,roughness:.11,envMap:reflection,envMapIntensity:.56,clearcoat:1,side:T.DoubleSide});
 const rubber=new T.MeshStandardMaterial({color:0x17191b,roughness:.87});
 const carbon=new T.MeshStandardMaterial({color:0x24272b,metalness:.38,roughness:.37});
 const alloy=new T.MeshStandardMaterial({color:opt.rim||0xc9ccd6,metalness:.84,roughness:.27,envMap:reflection});
 const disc=new T.MeshStandardMaterial({color:0x676660,metalness:.74,roughness:.56,envMap:reflection});
 const caliper=new T.MeshStandardMaterial({color:0xc64a24,metalness:.3,roughness:.3});
 const led=new T.MeshBasicMaterial({color:0xffedc8}),tail=new T.MeshBasicMaterial({color:0xc42224});
 const lens=new T.MeshStandardMaterial({color:0x16181b,roughness:.12,metalness:.40,envMap:reflection});
 function mesh(geometry,material,x=0,y=0,z=0,parent=body){
   const m=new T.Mesh(geometry,material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
 }
 const slab=(x,y,z,w,h,d,mat,parent=body)=>mesh(new T.BoxGeometry(w,h,d),mat,x,y,z,parent);
 function line(points,r,mat,parent=body){
   const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
   return mesh(new T.TubeGeometry(path,Math.max(8,points.length*3),r,5,false),mat,0,0,0,parent);
 }
 if(model===2){
   for(const x of [-.49,-.16,.16,.49]){mesh(new T.CylinderGeometry(.115,.115,.13,16).rotateX(Math.PI/2),carbon,x,.69,2.17);
     mesh(new T.CircleGeometry(.095,16),led,x,.69,2.25);}
   for(const x of [-.60,.60])line([[x,1.25,-.84],[x,1.46,-.50],[x,1.46,.14],[x,1.22,.36]],.031,carbon);
 }else if(model===6){
   const scoop=mesh(new T.SphereGeometry(1,18,9),carbon,0,.805,1.30);scoop.scale.set(.41,.11,.55);
   slab(0,.79,1.74,.63,.088,.065,lens);
 }else if(model===1||model===3){
   for(const side of [-1,1]){const inlet=mesh(new T.SphereGeometry(1,16,8),carbon,side*.998,.53,-.69);inlet.scale.set(.045,.16,.42);}
 }else if(model===7){line([[-.78,.63,2.20],[-.42,.54,2.34],[0,.51,2.39],[.42,.54,2.34],[.78,.63,2.20]],.014,led);}
 const hull=[panels.shell,fleet.hyper,fleet.rally,fleet.berlinetta,fleet.tourer,fleet.sportback,fleet.muscle,fleet.electric][model];
 mesh(panelGeometry(hull),paint);mesh(panelGeometry(panels.canopy),glass);mesh(panelGeometry(panels.roof),paint);
 mesh(panelGeometry(panels.intake),carbon);
 const wheels=[],flares=[],tails=[],beams=[];
 function lamp(x,y,z,shade,size){
   const s=new T.Sprite(new T.SpriteMaterial({map:glow,color:shade,transparent:true,opacity:.55,blending:T.AdditiveBlending,depthWrite:false}));s.position.set(x,y,z);s.scale.set(size,size,1);body.add(s);return s;
 }
 for(const side of [-1,1]){
   const mirror=points=>points.map(([x,y,z])=>[side*x,y,z]);
   line(mirror([[.65,.853,-1.65],[.62,1.18,-1.12],[.56,1.35,-.65],[.56,1.38,-.07],[.57,1.31,.23],[.68,.86,.85]]),.025,paint);
   line(mirror([[.72,.845,-1.46],[.80,.844,-.65],[.80,.825,.23],[.71,.816,.86]]),.014,alloy);
   line(mirror([[.71,1.21,-.74],[.78,.87,-.69]]),.028,carbon);
   line(mirror([[.98,.76,.83],[.991,.66,.55],[.98,.38,.36],[.979,.36,-.54],[1.005,.62,-.85],[1.02,.79,-.94]]),.009,rubber);
   slab(side*.983,.736,-.53,.028,.027,.17,carbon);
   line(mirror([[.76,.87,.53],[.89,.90,.49],[.99,.93,.40]]),.026,carbon);
   mesh(new T.SphereGeometry(1,14,8),paint,side*1.015,.945,.40).scale.set(.145,.055,.085);
   line(mirror([[.48,.565,2.26],[.74,.593,2.18],[.89,.67,2.00],[.95,.72,1.83]]),.064,lens);
   line(mirror([[.49,.579,2.30],[.73,.617,2.22],[.875,.680,2.035],[.945,.74,1.83]]),.017,led);
   for(const [x,y,z] of [[.59,.598,2.275],[.72,.623,2.237]]){
     const projector=mesh(new T.SphereGeometry(1,12,8),alloy,side*x,y+.022,z);
     projector.scale.set(.041,.027,.031);
     mesh(new T.CircleGeometry(.019,12),led,side*x,y+.023,z+.027);
   }
   lamp(side*.78,.625,2.20,0xffe4b7,.22);
   line(mirror([[.05,.714,-2.325],[.54,.739,-2.31],[.84,.758,-2.24],[.96,.792,-2.08]]),.054,lens);
   line(mirror([[.055,.723,-2.365],[.54,.753,-2.344],[.84,.773,-2.27],[.975,.802,-2.095]]),.017,tail);
   tails.push(lamp(side*.82,.77,-2.27,0xff2722,.19));
   line(mirror([[.99,.27,-.84],[1.015,.23,-.48],[1.012,.22,.50],[.987,.28,.87]]),.053,carbon);
   line(mirror([[.48,.737,1.85],[.42,.784,1.39],[.48,.802,.93]]),.009,carbon);
   slab(side*.62,.305,-2.235,.25,.11,.26,carbon);
   // Dense aero openings remain a single batched material in the finished body.
   for(let j=0;j<6;j++)slab(side*(.38+j*.086),.365,2.22-(j*.018),.022,.12,.07,carbon);
 }
 const fascia=mesh(new T.SphereGeometry(1,24,10),lens,0,.37,2.23);fascia.scale.set(.82,.13,.14);
 line([[-.82,.355,2.18],[-.61,.35,2.31],[0,.34,2.392],[.61,.35,2.31],[.82,.355,2.18]],.062,lens);
 line([[-.87,.27,2.12],[-.61,.255,2.31],[0,.25,2.41],[.61,.255,2.31],[.87,.27,2.12]],.028,carbon);
 for(const x of [-.28,-.14,0,.14,.28])slab(x,.35,2.40-Math.abs(x)*.06,.016,.066,.016,carbon);
 const diffuser=mesh(new T.SphereGeometry(1,24,12),carbon,0,.30,-2.19);diffuser.scale.set(.89,.14,.23);
 for(let j=-3;j<=3;j++)slab(j*.205,.252,-2.25,.025,.13,.30,carbon);
 if(opt.wing){const y=opt.wing===2?1.04:.89;for(const side of [-1,1])slab(side*.60,y-.055,-2.06,.035,.19,.12,carbon);
   const foil=mesh(new T.SphereGeometry(1,20,8),opt.wing===2?carbon:paint,0,y,-2.11);foil.scale.set(1.01,.036,.17);}
 if(opt.stripe){const mat=new T.MeshStandardMaterial({color:opt.stripe,roughness:.32});for(const x of [-.10,.10])line([[x,.846,.90],[x,.81,1.30],[x,.755,1.63],[x,.655,2.00],[x,.558,2.22]],.034,mat);}
 for(const z of [1.40,-1.40])for(const side of [-1,1]){
   const wheel=new T.Group();wheel.rotation.order='YXZ';wheel.position.set(side*.92,.44,z);car.add(wheel);wheels.push(wheel);
   const cylinder=(r,d,m,x)=>mesh(new T.CylinderGeometry(r,r,d,32).rotateZ(Math.PI/2),m,side*x,0,0,wheel);
   cylinder(.418,.21,rubber,0);cylinder(.306,.218,carbon,0);cylinder(.251,.023,disc,.11);
   const torus=(r,t,m,x)=>mesh(new T.TorusGeometry(r,t,8,32).rotateY(Math.PI/2),m,side*x,0,0,wheel);
   torus(.362,.060,rubber,.073);torus(.294,.016,alloy,.125);cylinder(.069,.04,alloy,.133);
   for(let j=0;j<10;j++){const a=j*Math.PI/5,sign=j%2?1:-1;
      const spoke=slab(side*.137,Math.sin(a)*.177,Math.cos(a)*.177,.030,.038,.235,alloy,wheel);spoke.rotation.x=-a+sign*.12;
   }
   slab(side*1.032,.47,z-.17,.036,.17,.086,caliper);
   batchCar(wheel);
 }
 const shadow=new T.Mesh(new T.PlaneGeometry(2.65,5.15),new T.MeshBasicMaterial({map:glow,color:0x000000,transparent:true,opacity:.68,depthWrite:false}));
 shadow.rotation.x=-Math.PI/2;shadow.position.y=.009;car.add(shadow);
 if(opt.glow){const under=shadow.clone();under.material=shadow.material.clone();under.material.color.set(opt.glow);under.material.blending=T.AdditiveBlending;under.position.y=.014;car.add(under);}
 for(const side of [-1,1]){
   const flame=mesh(new T.ConeGeometry(.10,.75,9).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x6daaff,transparent:true,opacity:.75}),side*.62,.30,-2.69);
   flame.visible=false;flares.push(flame);
   const beam=mesh(new T.ConeGeometry(.65,7,16,1,true).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffe5b5,transparent:true,opacity:.035,depthWrite:false,blending:T.AdditiveBlending}),side*.78,.58,5.70);
   beam.castShadow=false;beam.visible=false;beams.push(beam);
 }
 batchCar(body);
 // Rake all upper surfaces together, including glass, roof and pillars.
 if(rake)for(const m of body.children){
   if(!m.isMesh||!m.visible)continue;
   m.updateMatrix();const geo=m.geometry;geo.applyMatrix4(m.matrix);
   m.position.set(0,0,0);m.rotation.set(0,0,0);m.scale.set(1,1,1);
   const p=geo.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,p.getZ(i)+rake*Math.max(0,(p.getY(i)-.80)/.60));
   geo.computeVertexNormals();geo.computeBoundingSphere();
 }
 car.scale.set(width,height,length);
 car.userData={bm:paint,wh:wheels,fl:flares,tl:tail,tls:tails,bs:beams,body,width:2.08,shape:{height:.52,cabin:.55,length:2.45,center:-.32}};
 correctColors(car);return car;
}
