import * as T from 'three';

export function photoMode(renderer,scene,panel){
  const camera=new T.PerspectiveCamera(48,1,.1,1800),quadScene=new T.Scene(),screen=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const target=new T.WebGLRenderTarget(1,1);target.depthTexture=new T.DepthTexture(1,1);
  const shader=new T.ShaderMaterial({uniforms:{picture:{value:target.texture},depthMap:{value:target.depthTexture},pixel:{value:new T.Vector2()},focus:{value:6},blur:{value:0}},
   vertexShader:'varying vec2 tex;void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:`varying vec2 tex;uniform sampler2D picture,depthMap;uniform vec2 pixel;uniform float focus,blur;
    void main(){float d=texture2D(depthMap,tex).r;float z=.1*1800./(1800.-d*(1800.-.1));
    float radius=blur*min(abs(z-focus)/max(.1,z),1.);vec3 col=texture2D(picture,tex).rgb;
    for(int i=0;i<12;i++){float a=float(i)*2.39996;vec2 off=vec2(cos(a),sin(a))*sqrt((float(i)+.5)/12.);
      col+=texture2D(picture,tex+pixel*radius*off).rgb;}
    gl_FragColor=vec4(col/13.,1.);
    #include <encodings_fragment>
    }`});
  quadScene.add(new T.Mesh(new T.PlaneGeometry(2,2),shader));
  const center=new T.Vector3(),dims=new T.Vector2(),controls=[...panel.querySelectorAll('input')];
  const supportsDepth=renderer.capabilities.isWebGL2||renderer.extensions.has('WEBGL_depth_texture');
  controls[4].disabled=!supportsDepth;
  let previousExposure=1,heading=0;
  function render(){
    const [angle,height,distance,exposure,aperture]=controls.map(el=>Number(el.value)),a=heading+angle*Math.PI/180;
    renderer.getDrawingBufferSize(dims);camera.aspect=dims.x/dims.y;camera.updateProjectionMatrix();
    camera.position.set(center.x+Math.sin(a)*distance,center.y+height,center.z+Math.cos(a)*distance);camera.lookAt(center);
    renderer.toneMappingExposure=exposure;
    if(aperture&&supportsDepth){
      target.setSize(dims.x,dims.y);shader.uniforms.pixel.value.set(1/dims.x,1/dims.y);
      shader.uniforms.focus.value=camera.position.distanceTo(center);shader.uniforms.blur.value=aperture;
      renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(null);renderer.render(quadScene,screen);
    }else renderer.render(scene,camera);
  }
  return {get active(){return !panel.hidden;},render,open(car){
    previousExposure=renderer.toneMappingExposure;heading=car.rotation.y;center.copy(car.position);center.y+=.6;
    panel.hidden=false;
  },close(){renderer.toneMappingExposure=previousExposure;panel.hidden=true;target.dispose();},save(){
    render();renderer.domElement.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='Sunset-Rush-5.0-preview.png';link.click();setTimeout(()=>URL.revokeObjectURL(url),3000);});
  }};
}
