import * as T from 'three';
import {makeWindscreen} from './windscreen.js';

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
 const needles=[];
 for(const x of [-.076,.028]){
   add(new T.CircleGeometry(.049,24),new T.MeshBasicMaterial({color:0x142127}),x,-.157,-.67);
   add(new T.TorusGeometry(.047,.0025,4,24),new T.MeshBasicMaterial({color:0x99aeaa}),x,-.157,-.663);
   const pivot=new T.Group();pivot.position.set(x,-.157,-.658);group.add(pivot);
   const needle=new T.Mesh(new T.BoxGeometry(.003,.037,.003),new T.MeshBasicMaterial({color:0xfaaa55}));
   needle.position.y=.018;pivot.add(needle);needles.push(pivot);
 }
 const screen=makeWindscreen();group.add(screen.group);
 group.userData.update=(steer,speedRatio,rpmRatio,weather=0,time=0)=>{
   screen.update(weather,time);
   wheel.rotation.z=-steer*.8;
   [speedRatio,rpmRatio].forEach((ratio,i)=>needles[i].rotation.z=2.27-4.54*Math.max(0,Math.min(ratio,1)));
 };
 group.userData.select=model=>{
   const colors=[0xbf8d59,0xf1bb36,0xcf4343,0x9b3d30,0x986943,0x7998ab,0xb67544,0x5ccdd6];
   accent.color.setHex(colors[model]);dash.scale.y=[.32,.27,.36,.26,.34,.35,.37,.29][model];
   rail.rotation.z=[0,-.05,.01,-.04,.025,0,.035,-.02][model];
 };
 group.userData.wheel=wheel;group.visible=false;return group;
}
