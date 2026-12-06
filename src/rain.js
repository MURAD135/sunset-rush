import * as T from 'three';

export function createRain(count=2400){
  const starts=new Float32Array(count*6),tips=new Float32Array(count*2);
  let seed=77;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<count;i++){
    const drop=[(random()-.5)*70,random()*28,(random()-.5)*70];
    starts.set(drop,i*6);starts.set(drop,i*6+3);tips[i*2+1]=1;
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(starts,3));
  geometry.setAttribute('tip',new T.BufferAttribute(tips,1));
  const uniforms={fall:{value:0},wind:{value:0},rainDensity:{value:1}};
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    vertexShader:`attribute float tip;uniform float fall,wind;varying float fade;
      void main(){
        float y=mod(position.y-fall,28.);
        vec3 p=vec3(position.x+(28.-y)*wind-tip*1.15*wind,y+tip*1.15,position.z);
        fade=smoothstep(0.,1.2,y)*(1.-smoothstep(25.,28.,y));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:'uniform float rainDensity;varying float fade;void main(){gl_FragColor=vec4(.72,.82,.96,.46*fade*rainDensity);}'});
  const mesh=new T.LineSegments(geometry,material);mesh.frustumCulled=false;mesh.visible=false;
  return {mesh,advance(dt,storm,x,y,z){
    uniforms.fall.value=(uniforms.fall.value+dt*(storm?60:45))%28;
    uniforms.wind.value=storm?.32:.12;mesh.position.set(x,y,z);
  }};
}
