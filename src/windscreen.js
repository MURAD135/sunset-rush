import * as T from 'three';

export function makeWindscreen(){
  const group=new T.Group(),pivot=new T.Group();
  const elapsed={value:0},sweep={value:0};
  const glass=new T.Mesh(new T.PlaneGeometry(2.8,1.35),new T.ShaderMaterial({
    uniforms:{elapsed,sweep},transparent:true,depthWrite:false,
    vertexShader:'varying vec2 glassXY;void main(){glassXY=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 glassXY;uniform float elapsed,sweep;
      float random(vec2 id){return fract(sin(dot(id,vec2(15.71,61.83)))*43758.545);}
      void main(){
        vec2 p=glassXY*vec2(68.,52.);p.y+=elapsed*.90;
        vec2 cell=floor(p);float seed=random(cell);vec2 local=fract(p)-.5;
        local.x+=(seed-.5)*.56;local.y+=(random(cell.yx+1.)-.5)*.52;
        float radius=.065+.12*seed;float d=length(local*vec2(1.,.72));
        float bead=1.-smoothstep(radius*.65,radius,d);
        vec2 fromPivot=glassXY-vec2(-.25,-.29);
        float angle=atan(fromPivot.y,fromPivot.x),r=length(fromPivot);
        float wiped=step(.06,angle)*step(angle,1.83)*(1.-smoothstep(.54,.57,r));
        wiped*=smoothstep(.145,.16,r);
        float clear=1.-wiped*(.80+.18*exp(-7.*abs(angle-sweep)));
        gl_FragColor=vec4(mix(vec3(.12,.20,.24),vec3(.88,.95,1.),smoothstep(-.02,.08,local.y-local.x)),bead*clear*.62);
      }`
  }));
  glass.position.z=-.82;glass.renderOrder=4;group.add(glass);
  const rubber=new T.MeshStandardMaterial({color:0x172025,roughness:.7});
  pivot.position.set(-.25,-.29,-.80);group.add(pivot);
  const arm=new T.Mesh(new T.BoxGeometry(.28,.007,.005),rubber);
  arm.position.x=.14;pivot.add(arm);
  const blade=new T.Mesh(new T.BoxGeometry(.34,.012,.009),rubber);
  blade.position.set(.39,.004,0);pivot.add(blade);
  group.visible=false;
  return {group,update(weather,time){
    group.visible=weather>0;if(!group.visible)return;
    elapsed.value=time;sweep.value=.06+(1-Math.cos(time*(weather===2?5.8:3.4)))*.88;
    pivot.rotation.z=sweep.value;
  }};
}
