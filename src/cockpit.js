import * as T from 'three';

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
 for(const x of [-.076,.028]){
   add(new T.CircleGeometry(.049,24),new T.MeshBasicMaterial({color:0x142127}),x,-.157,-.67);
   add(new T.TorusGeometry(.047,.0025,4,24),new T.MeshBasicMaterial({color:0x99aeaa}),x,-.157,-.663);
   const needle=add(new T.BoxGeometry(.003,.036,.003),new T.MeshBasicMaterial({color:0xfaaa55}),x-.007,-.143,-.658);needle.rotation.z=.5;
 }
 group.userData.wheel=wheel;group.visible=false;return group;
}
