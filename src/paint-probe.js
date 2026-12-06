import * as T from 'three';

export function createPaintProbe(renderer,scene,size=128){
  const target=new T.WebGLCubeRenderTarget(size);
  const camera=new T.CubeCamera(.25,1200,target);
  const map={value:target.texture},strength={value:0};
  let face=0,elapsed=0,ready=0;
  function bind(material){
    const base=material.onBeforeCompile.bind(material),key=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>key+'-local-probe';
    material.onBeforeCompile=shader=>{
      base(shader,renderer);
      shader.uniforms.localCoatMap=map;
      shader.uniforms.localCoatStrength=strength;
      shader.fragmentShader='uniform samplerCube localCoatMap; uniform float localCoatStrength;\n'+shader.fragmentShader.replace('#include <tonemapping_fragment>',`
        vec3 eyeRay=normalize(-vViewPosition);
        vec3 ray=inverseTransformDirection(reflect(eyeRay,normal),viewMatrix);
        float edge=.15+.85*pow(1.-max(dot(-eyeRay,normal),0.),3.);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,textureCube(localCoatMap,ray).rgb,localCoatStrength*edge);
        #include <tonemapping_fragment>`);
    };
    material.needsUpdate=true;
  }
  function update(dt,enabled,car,cockpit){
    if(!enabled){strength.value=0;ready=0;return;}
    elapsed+=dt;if(elapsed<(size>128?.016:.09)&&ready===6)return;elapsed=0;
    camera.position.copy(car.position);camera.position.y+=1;camera.updateMatrixWorld(true);
    const old=renderer.getRenderTarget(),outside=car.visible,inside=cockpit.visible;
    car.visible=false;cockpit.visible=false;
    try{renderer.setRenderTarget(target,face);renderer.render(scene,camera.children[face]);}
    finally{renderer.setRenderTarget(old);car.visible=outside;cockpit.visible=inside;}
    face=(face+1)%6;ready=Math.min(6,ready+1);strength.value=ready===6?(size>128?.66:.38):0;
  }
  return {bind,update};
}
