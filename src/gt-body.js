import * as T from 'three';
import donor from './assets/gt-coachwork.json';
import {sliceGeometry} from './slice-geometry.js';

export function addGTBody(body,{paint,glass,rubber,carbon,alloy,led,tail,reflection},stripe){
  const finish=(color,roughness,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
  const mats={paint,glass,led,tail,trim:rubber,alloy,graphite:finish(0x465059,.29,.73),
    mirror:new T.MeshStandardMaterial({color:0xe4edf1,metalness:1,roughness:.06,envMap:reflection}),
    leather:finish(0x985d40,.66),leatherDark:finish(0x312d2c,.77),liner:finish(0x373739,.83),
    mechanical:carbon,dash:finish(0x202a2c,.57),amber:new T.MeshBasicMaterial({color:0xf2a546})};
  glass.color.setHex(0x72888e);glass.opacity=.29;glass.envMapIntensity=1.28;
  paint.clearcoatRoughness=.065;paint.envMapIntensity=1.08;
  if(stripe){
    paint.onBeforeCompile=shader=>{
      shader.uniforms.stripeTint={value:new T.Color(stripe).convertSRGBToLinear()};
      shader.vertexShader='varying vec3 panelPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npanelPoint=position;');
      shader.fragmentShader='varying vec3 panelPoint;uniform vec3 stripeTint;\n'+shader.fragmentShader.replace('#include <color_fragment>',
        '#include <color_fragment>\nfloat band=1.-smoothstep(.029,.034,abs(abs(panelPoint.x)-.105));diffuseColor.rgb=mix(diffuseColor.rgb,stripeTint,band*step(.86,panelPoint.z)*step(.55,panelPoint.y));');
    };
  }
  paint.customProgramCacheKey=()=>stripe?'gt-striped':'gt-base';
  for(const [slot,record] of Object.entries(donor)){
    const m=new T.Mesh(sliceGeometry(record),mats[slot]);m.castShadow=slot!=='glass';m.receiveShadow=true;
    if(slot==='glass')m.renderOrder=1;
    body.add(m);
  }
}
