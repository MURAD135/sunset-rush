import * as T from 'three';
import {makeWindscreen} from './windscreen.js';
import {cars} from './catalogue.js';

export function makeCockpit(){
 const group=new T.Group(),trim=new T.MeshStandardMaterial({color:0x1b2023,roughness:.78}),rim=new T.MeshStandardMaterial({color:0x0a0c0e,roughness:.64});
 function add(geo,mat,x,y,z){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);group.add(m);return m}
 const dash=add(new T.SphereGeometry(1,32,12),trim,.19,-.49,-.62);dash.scale.set(1.16,.32,.27);
 const wheel=add(new T.TorusGeometry(.143,.022,9,36),rim,-.025,-.215,-.48);
 const center=new T.Mesh(new T.BoxGeometry(.12,.065,.035),trim);wheel.add(center);
 for(const angle of [.3,Math.PI-.3,-Math.PI/2]){const spoke=new T.Mesh(new T.BoxGeometry(.128,.014,.015),trim);spoke.position.set(.075*Math.cos(angle),.075*Math.sin(angle),0);spoke.rotation.z=angle;wheel.add(spoke);}
 for(const side of [-1,1]){
   const post=add(new T.CylinderGeometry(.028,.047,.95,9),trim,side*.54,.08,-.60);post.rotation.z=-side*.32;
 }
 const accent=new T.MeshStandardMaterial({color:0xb78d64,roughness:.48,metalness:.55});
 const rail=add(new T.BoxGeometry(1.36,.008,.025),accent,.18,-.245,-.54);
 for(let i=0;i<6;i++)add(new T.BoxGeometry(.102,.003,.009),rim,.29,-.19-i*.009,-.565);
 const brushed=new T.MeshStandardMaterial({color:0x8e969c,roughness:.38,metalness:.72});
 for(const side of [-1,1]){
   const paddle=add(new T.BoxGeometry(.025,.098,.012),brushed,-.025+side*.104,-.213,-.508);
   paddle.rotation.z=-side*.26;
   const key=add(new T.BoxGeometry(.036,.015,.015),rim,0,0,0);
   wheel.attach(key);key.position.set(side*.081,.014,.013);
 }
 const consoleFace=add(new T.BoxGeometry(.14,.095,.022),trim,.20,-.28,-.49);
 for(let i=0;i<3;i++){
   const knob=add(new T.CylinderGeometry(.013,.013,.012,16),brushed,.15+i*.044,-.278,-.468);
   knob.rotation.x=Math.PI/2;
   add(new T.BoxGeometry(.002,.009,.003),rim,knob.position.x,-.272,-.46);
 }
 const needles=[],faces=[];
 for(const x of [-.076,.028]){
   const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
   const texture=new T.CanvasTexture(canvas);texture.encoding=T.sRGBEncoding;
   faces.push({ctx:canvas.getContext('2d'),texture});
   add(new T.CircleGeometry(.049,48),new T.MeshBasicMaterial({map:texture}),x,-.157,-.67);
   add(new T.TorusGeometry(.047,.0025,4,24),new T.MeshBasicMaterial({color:0x99aeaa}),x,-.157,-.663);
   const pivot=new T.Group();pivot.position.set(x,-.157,-.658);group.add(pivot);
   const needle=new T.Mesh(new T.BoxGeometry(.003,.037,.003),new T.MeshBasicMaterial({color:0xfaaa55}));
   needle.position.y=.018;pivot.add(needle);needles.push(pivot);
 }
 // One draw call for the graduated shift lights. The buffer changes only at thresholds.
 const shiftLights=new T.InstancedMesh(new T.BoxGeometry(.013,.004,.003),new T.MeshBasicMaterial(),7);
 const lampFrame=new T.Matrix4(),lampColor=new T.Color();
 for(let i=0;i<7;i++){
   shiftLights.setMatrixAt(i,lampFrame.makeTranslation(-.075+i*.017,-.099,-.664));
   shiftLights.setColorAt(i,lampColor.setHex(0x172424));
 }
 group.add(shiftLights);
 let lastLamps=-1;
 const screen=makeWindscreen();group.add(screen.group);
 group.userData.update=(steer,speedRatio,rpmRatio,weather=0,time=0)=>{
   screen.update(weather,time);
   const lamps=Math.max(0,Math.min(7,Math.floor((rpmRatio-.64)/.05)));
   if(lamps!==lastLamps){
     for(let i=0;i<7;i++){
       const color=i>=lamps?0x172424:i<3?0x79eab0:i<5?0xffbf5a:0xff5147;
       shiftLights.setColorAt(i,lampColor.setHex(color));
     }
     shiftLights.instanceColor.needsUpdate=true;lastLamps=lamps;
   }
   wheel.rotation.z=-steer*.8;
   [speedRatio,rpmRatio].forEach((ratio,i)=>needles[i].rotation.z=2.27-4.54*Math.max(0,Math.min(ratio,1)));
 };
 group.userData.select=model=>{
   const colors=[0xbf8d59,0xf1bb36,0xcf4343,0x9b3d30,0x986943,0x7998ab,0xb67544,0x5ccdd6];
   accent.color.setHex(colors[model]);dash.scale.y=[.32,.27,.36,.26,.34,.35,.37,.29][model];
   consoleFace.rotation.z=(model===2||model===6)?.042:0;
   rail.rotation.z=[0,-.05,.01,-.04,.025,0,.035,-.02][model];
   faces.forEach(({ctx,texture},dial)=>{
     ctx.fillStyle='#102026';ctx.fillRect(0,0,256,256);
     ctx.textAlign='center';ctx.textBaseline='middle';
     const max=dial?cars[model].redline/1000:300;
     for(let i=0;i<=30;i++){
       const a=-Math.PI/2-2.27+i*4.54/30,c=Math.cos(a),s=Math.sin(a),major=i%5===0;
       ctx.strokeStyle=dial&&i>=26?'#f57448':'#e3e4d3';ctx.lineWidth=major?4:2;
       ctx.beginPath();ctx.moveTo(128+c*(major?84:95),128+s*(major?84:95));ctx.lineTo(128+c*106,128+s*106);ctx.stroke();
       if(major){ctx.fillStyle=ctx.strokeStyle;ctx.font='bold 18px sans-serif';ctx.fillText(String(Math.round(i*max/30)),128+c*67,128+s*67);}
     }
     ctx.font='bold 15px sans-serif';ctx.fillStyle='#ddb78e';ctx.fillText(dial?'RPM × 1000':'km/h',128,182);texture.needsUpdate=true;
   });
 };
 group.userData.wheel=wheel;group.visible=false;return group;
}
