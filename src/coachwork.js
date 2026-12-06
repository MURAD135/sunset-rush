import {cars} from './catalogue.js';
import {addGTBody} from './gt-body.js';
import fasciaKit from './assets/gt-fascia.json';
import contactMask from './assets/gt-contact.png?inline';
import fleet from './assets/fleet.json';
import * as T from 'three';
import panels from './assets/fastback.json';
import brakes from './assets/brakes.json';
import paddock from './assets/paddock.json';
import cabins from './assets/cabins.json';
import {batchCar,correctColors} from './resources.js';

function panelGeometry(data){
  const geo=new T.BufferGeometry(),pos=new Float32Array(data.p.length),uv=new Float32Array(data.p.length/3*2);
  for(let i=0;i<pos.length;i++)pos[i]=data.p[i]/10000;
  for(let i=0;i<pos.length/3;i++){uv[2*i]=pos[3*i]*.45+.5;uv[2*i+1]=pos[3*i+2]*.2+.5;}
  geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('uv',new T.BufferAttribute(uv,2));geo.setIndex(data.i);geo.computeVertexNormals();return geo;
}
const decoded=new WeakMap();
function cabinGeometry(data){
  let panel=decoded.get(data);
  if(!panel){
    const bytes=value=>Uint8Array.from(atob(value),c=>c.charCodeAt(0)).buffer;
    panel={p:new Int16Array(bytes(data.xyz)),i:new Uint16Array(bytes(data.tri))};
    decoded.set(data,panel);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from(panel.p,v=>v/10000),3));
  geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(panel.p.length/3*2),2));
  geo.setIndex(new T.BufferAttribute(panel.i,1));geo.computeVertexNormals();
  return geo;
}
export function spectatorGeometry(head){
 const part=paddock[head?'face':'jacket'],geo=cabinGeometry(part);
 const shade=Uint8Array.from(atob(part.shade),c=>c.charCodeAt(0)),tints=[];
 for(const tone of shade){const v=(tone/255)**2;tints.push(v,v,v);}
 geo.setAttribute('color',new T.Float32BufferAttribute(tints,3));return geo;
}
// Width, height and length of each body, followed by the greenhouse rake.
const proportions=[
 [1,1,1,0],[1.08,.83,1.01,-.18],[.92,1.13,.86,.25],[1.04,.90,.96,-.08],
 [1.04,.97,1.12,-.16],[.97,1.09,1.03,.28],[1.06,1.03,1.10,-.24],[1,.95,1.06,.19]
];
export function buildFastback(color,opt,reflection,glow,model=0,art=false){
 const [,height,,rake]=proportions[model],spec=cars[model];
 const width=spec.trackWidth/1.84,length=spec.wheelbase/2.8;
 const car=new T.Group(),body=new T.Group();car.add(body);
 const paint=new T.MeshPhysicalMaterial({color,metalness:.68,roughness:opt.fin===1?.60:opt.fin===2?.17:.25,clearcoat:opt.fin===1?0:1,clearcoatRoughness:.10,envMap:reflection,envMapIntensity:.72,side:T.DoubleSide});
 const glass=new T.MeshPhysicalMaterial({color:0x31464d,metalness:.09,roughness:.07,envMap:reflection,envMapIntensity:.8,clearcoat:1,side:T.DoubleSide,transparent:true,opacity:.57,depthWrite:false});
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
 }else if(model===6){
   const scoop=mesh(new T.SphereGeometry(1,18,9),carbon,0,.805,1.30);scoop.scale.set(.41,.11,.55);
   slab(0,.79,1.74,.63,.088,.065,lens);
 }else if(model===1||model===3){
   for(const side of [-1,1]){const inlet=mesh(new T.SphereGeometry(1,16,8),carbon,side*.998,.53,-.69);inlet.scale.set(.045,.16,.42);}
 }else if(model===7){line([[-.78,.63,2.20],[-.42,.54,2.34],[0,.51,2.39],[.42,.54,2.34],[.78,.63,2.20]],.014,led);}
 const name=['gt','hyper','rally','berlinetta','tourer','sportback','muscle','electric'][model];
 const hull=[panels.shell,fleet.hyper,fleet.rally,fleet.berlinetta,fleet.tourer,fleet.sportback,fleet.muscle,fleet.electric][model];
 const bodyIndices=new Uint16Array(Uint8Array.from(atob(cabins[name].bodyIndices),c=>c.charCodeAt(0)).buffer);
 const shell=model?mesh(panelGeometry({p:hull.p,i:new T.BufferAttribute(bodyIndices,1)}),paint):null;
 if(model)mesh(panelGeometry(panels.intake),carbon);
 const wheels=[],flares=[],tails=[],beams=[];
 function lamp(x,y,z,shade,size){
   const s=new T.Sprite(new T.SpriteMaterial({map:glow,color:shade,transparent:true,opacity:.55,blending:T.AdditiveBlending,depthWrite:false}));s.position.set(x,y,z);s.scale.set(size,size,1);body.add(s);return s;
 }
 if(model===0){
   addGTBody(body,{paint,glass,rubber,carbon,alloy,led,tail,reflection},opt.stripe);
   if(art){
     glass.color.setHex(0x1a3344);glass.opacity=.72;glass.envMapIntensity=1.5;
     paint.metalness=.79;paint.roughness=opt.fin===1?.58:.165;paint.envMapIntensity=.83;
     alloy.color.setHex(opt.rim||0x89959e);alloy.roughness=.19;
     for(const side of [-1,1]){
       line([[side*.92,.22,1.06],[side*.997,.20,.62],[side*1.01,.19,-.65],[side*.97,.28,-1.03]],.036,carbon);
       line([[side*.84,.205,1.84],[side*.71,.17,2.08],[side*.37,.154,2.24],[0,.15,2.26]],.028,carbon);
       for(let k=0;k<3;k++)slab(side*(.16+k*.126),.24,-2.065,.032,.112,.29,carbon);
     }
     body.scale.set(1.028,.97,1.015);
   }
   const fasciaMats={bezel:lens,inlet:rubber,vanes:carbon,brake:tail};
   for(const [slot,data] of Object.entries(fasciaKit))mesh(panelGeometry(data),fasciaMats[slot]);
   for(const side of [-1,1])tails.push(lamp(side*.81,.74,-1.96,0xff2722,.12));
 }else for(const side of [-1,1]){
   const mirror=points=>points.map(([x,y,z])=>[side*x,y,z]);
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

   // Dense aero openings remain a single batched material in the finished body.
   for(let j=0;j<6;j++)slab(side*(.38+j*.086),.365,2.22-(j*.018),.022,.12,.07,carbon);
 }
 if(model){
 const fascia=mesh(new T.SphereGeometry(1,24,10),lens,0,.37,2.23);fascia.scale.set(.82,.13,.14);
 line([[-.82,.355,2.18],[-.61,.35,2.31],[0,.34,2.392],[.61,.35,2.31],[.82,.355,2.18]],.062,lens);
 line([[-.87,.27,2.12],[-.61,.255,2.31],[0,.25,2.41],[.61,.255,2.31],[.87,.27,2.12]],.028,carbon);
 for(const x of [-.28,-.14,0,.14,.28])slab(x,.35,2.40-Math.abs(x)*.06,.016,.066,.016,carbon);
 }
 const outlets=[
   ['round',[-.66,.66]],['rect',[-.31,.31]],['round',[-.63]],['oval',[-.66,.66]],
   ['rect',[-.62,.62]],['round',[-.63,-.43,.43,.63]],['round',[-.75,-.54,.54,.75]],['',[]]
 ][model];
 for(const x of outlets[1]){
   mesh(cabinGeometry(paddock[outlets[0]+'_rim']),alloy,x,.328,model?-2.386:-2.05);
   mesh(cabinGeometry(paddock[outlets[0]+'_bore']),rubber,x,.328,model?-2.386:-2.05);
 }
 if(model===7)for(const x of [-.57,-.285,0,.285,.57])mesh(cabinGeometry(paddock.vane),carbon,x,.31,-2.30);
 if(model){
 const diffuser=mesh(new T.SphereGeometry(1,24,12),carbon,0,.30,-2.19);diffuser.scale.set(.89,.14,.23);
 for(let j=-3;j<=3;j++)slab(j*.205,.252,-2.25,.025,.13,.30,carbon);
 }
 if(opt.wing){const y=(opt.wing===2?1.04:.89)+(model===0?.14:0);for(const side of [-1,1])slab(side*.60,y-.055,model?-2.06:-1.72,.035,.19,.12,carbon);
   const foil=mesh(new T.SphereGeometry(1,20,8),opt.wing===2?carbon:paint,0,y,model?-2.11:-1.79);foil.scale.set(1.01,.036,.17);}
 if(model&&opt.stripe){const mat=new T.MeshStandardMaterial({color:opt.stripe,roughness:.32});for(const x of [-.10,.10])line([[x,.846,.90],[x,.81,1.30],[x,.755,1.63],[x,.655,2.00],[x,.558,2.22]],.034,mat);}
 for(const z of [1.40,-1.40])for(const side of [-1,1]){
   const wheel=new T.Group();wheel.rotation.order='YXZ';wheel.position.set(side*.92,.44,z);car.add(wheel);wheels.push(wheel);
   const cylinder=(r,d,m,x)=>mesh(new T.CylinderGeometry(r,r,d,32).rotateZ(Math.PI/2),m,side*x,0,0,wheel);
   cylinder(.418,.21,rubber,0);cylinder(.306,.16,carbon,0);
   const rotor=new T.LOD();rotor.position.x=side*.109;
   for(const [geometry,distance] of [[brakes.high,0],[brakes.low,9]]){
     const plate=new T.Mesh(panelGeometry(geometry),disc);plate.receiveShadow=true;rotor.addLevel(plate,distance);
   }
   wheel.add(rotor);
   const torus=(r,t,m,x)=>mesh(new T.TorusGeometry(r,t,8,32).rotateY(Math.PI/2),m,side*x,0,0,wheel);
   torus(.362,.060,rubber,.073);torus(.294,.016,alloy,.125);cylinder(.069,.04,alloy,.133);
   const rim=cabinGeometry(cabins[name].rim);
   if(side<0){
     rim.scale(-1,1,1);const idx=Array.from(rim.index.array);
     for(let i=0;i<idx.length;i+=3)[idx[i+1],idx[i+2]]=[idx[i+2],idx[i+1]];
     rim.setIndex(idx);
   }
   mesh(rim,alloy,0,0,0,wheel);
   for(let bolt=0;bolt<5;bolt++){const a=bolt*Math.PI*2/5;
     const lug=mesh(new T.CylinderGeometry(.012,.012,.012,6).rotateZ(Math.PI/2),disc,side*.158,Math.sin(a)*.049,Math.cos(a)*.049,wheel);lug.castShadow=false;
   }
   slab(side*1.032,.47,z-.17,.036,.17,.086,caliper);
   batchCar(wheel);
 }
 const shadow=new T.Mesh(new T.PlaneGeometry(2.65,5.15),new T.MeshBasicMaterial({map:glow,color:0x000000,transparent:true,opacity:.68,depthWrite:false}));
 if(model===0){shadow.geometry.dispose();shadow.geometry=new T.PlaneGeometry(3.16,5.96);shadow.material.map=null;shadow.material.alphaMap=new T.TextureLoader().load(contactMask);shadow.material.opacity=.78;}
 shadow.rotation.x=-Math.PI/2;shadow.position.y=model===0?.048:.009;car.add(shadow);
 if(opt.glow){const under=shadow.clone();under.material=shadow.material.clone();under.material.map=glow;under.material.alphaMap=null;under.material.color.set(opt.glow);under.material.blending=T.AdditiveBlending;under.position.y=.014;car.add(under);}
 for(const x of outlets[1]){
   const flame=mesh(new T.ConeGeometry(.10,.75,9).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x6daaff,transparent:true,opacity:.75}),x,.328,model?-2.69:-2.35);
   flame.visible=false;flares.push(flame);
 }
 for(const side of [-1,1]){
   const beam=mesh(new T.ConeGeometry(.65,7,16,1,true).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffe5b5,transparent:true,opacity:.035,depthWrite:false,blending:T.AdditiveBlending}),side*.78,.58,5.70);
   beam.castShadow=false;beam.visible=false;beams.push(beam);
 }
 // Fit the trim to each sculpted nose and tail before material batching.
 // Preserve smooth indexed normals across the body when the cabin is raked.
 if(model){
   const stations=[-2.34,-1.65,-.55,.45,1.40,2.03,2.38];
   const gtWidths=[.67,1.06,.98,.98,1.04,.97,.63],gtDecks=[.71,.89,.79,.77,.75,.64,.48];
   const cabinHeights=[1,.78,1.43,.86,1.05,1.27,1.10,.94];
   const rearCabin=[0,-.09,-.48,-.14,.13,-.34,.21,-.20];
   function fit(x,y,z,trim){
     if(trim&&Math.abs(z)>.85){
       let i=1;while(i<6&&z>stations[i])i++;
       const f=Math.max(0,Math.min(1,(z-stations[i-1])/(stations[i]-stations[i-1])));
       const mix=a=>a[i-1]+(a[i]-a[i-1])*f;
       const fade=Math.min(1,(Math.abs(z)-.85)/.65);
       x*=1+fade*(mix(hull.widths)/mix(gtWidths)-1);
       y+=fade*(mix(hull.decks)-mix(gtDecks))*Math.min(1,Math.max(0,(y-.23)/.34));
     }
     if(trim&&y>.80&&Math.abs(z)<1.8){
       const upper=y-.80;z+=upper*(rake+rearCabin[model]*Math.max(0,-z))/.60;
       y=.80+upper*cabinHeights[model];
     }
     return [x,y,z];
   }
   for(const part of body.children){
     if(part===shell||!part.visible)continue;
     if(part.isSprite){part.position.fromArray(fit(...part.position.toArray(),true));continue;}
     if(!part.isMesh||!part.castShadow)continue;
     part.updateMatrix();const geometry=part.geometry;geometry.applyMatrix4(part.matrix);
     part.position.set(0,0,0);part.rotation.set(0,0,0);part.scale.set(1,1,1);
     const points=geometry.attributes.position;
     for(let i=0;i<points.count;i++)points.setXYZ(i,...fit(points.getX(i),points.getY(i),points.getZ(i),true));
     geometry.computeVertexNormals();geometry.computeBoundingSphere();
   }
 }
 const leather=new T.MeshStandardMaterial({color:[0x996447,0x534841,0x8e4134,0x9b5b3a,0xb89169,0x72747b,0x603a36,0xb8b4a5][model],roughness:.82,side:T.DoubleSide});
 const cabinMats={roof:paint,glass,posts:carbon,seats:leather,dash:rubber,trim:alloy,led,stop:tail};
 if(model)for(const [key,data] of Object.entries(cabins[name])){
   if(key==='rim'||key==='bodyIndices')continue;
   const part=mesh(cabinGeometry(data),cabinMats[key]);
   if(key==='glass'){part.castShadow=false;part.renderOrder=1;}
 }
 batchCar(body);
 const paintSurface=body.children.find(part=>part.material===paint);
 const dents=new Map();
 function dent(strength,x=0,z=2.2){
   if(!paintSurface||(!strength&&!dents.size))return;
   const geometry=paintSurface.geometry,pos=geometry.attributes.position;
   if(!strength){
     for(const [i,xyz] of dents)pos.setXYZ(i,...xyz);
     dents.clear();
   }else{
     // Store only affected vertices, with their original position for pit repairs.
     const kx=Math.max(-.94,Math.min(.94,x)),kz=Math.max(-2.2,Math.min(2.2,z));
     for(let i=0;i<pos.count;i++){
       const a=pos.getX(i),b=pos.getY(i),c=pos.getZ(i);
       if(b>.99||b<.19)continue;
       const radius=((a-kx)/.74)**2+((c-kz)/.89)**2;
       if(radius>=1)continue;
       if(!dents.has(i))dents.set(i,[a,b,c]);
       const original=dents.get(i),depth=(1-radius)**2*strength*.42;
       const inset=(axis,value)=>Math.sign(value)*Math.max(0,Math.abs(original[axis])-Math.min(.24,Math.abs(original[axis]-value)+depth));
       pos.setXYZ(i,Math.abs(kx)>.55?inset(0,a):a,b,Math.abs(kz)>1.4?inset(2,c):c);
     }
   }
   pos.needsUpdate=true;geometry.computeVertexNormals();
 }
 const marks=[];
 for(const side of [-1,1])for(let j=0;j<5;j++){
   const level=.48+j*.027,start=-.68+j*.065;
   marks.push(side*1.006,level,start,side*1.006,level+.025,start+.33);
 }
 const scratches=new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(marks,3)),
   new T.LineBasicMaterial({color:0xe0d4bf,transparent:true,opacity:0,depthWrite:false}));
 scratches.visible=false;body.add(scratches);
 // The simulation origin is the centre of mass, while the authored body is centred between axles.
 const centreOffset=(spec.frontWeight-.5)*2.8;
 for(const part of car.children)part.position.z-=centreOffset;
 car.scale.set(width,height,length);
 car.userData={bm:paint,wh:wheels,fl:flares,tl:tail,tls:tails,bs:beams,body,scratches,dent,width:2.08,shape:{height:.52,cabin:.55,length:2.45,center:-.32}};
 correctColors(car);return car;
}
