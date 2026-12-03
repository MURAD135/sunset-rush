import {ShaderChunk} from 'three';

// The same broad depressions drive tire contacts and the PBR water film.
export function roadWetness(weather,surface){return surface===0?([0,.62,1][weather]||0):0;}

const pavedNormals=ShaderChunk.normal_fragment_maps.replaceAll('normalMap, vUv','normalMap, roadXZ*.65');

export function standingWater(x,z,rainfall){
  if(!rainfall)return 0;
  const contour=Math.sin(x*.15+Math.sin(z*.075)*1.7)*.55+Math.cos(z*.19+x*.034)*.3+Math.sin(x*.43-z*.27)*.15;
  const fill=Math.max(0,Math.min(1,(contour-.66+rainfall*.42)/.28));
  return fill*fill*(3-2*fill)*rainfall;
}

export function wetRoadMaterial(material,rainfall,clock,fine,reflection,scanned=false){
  material.customProgramCacheKey=()=>scanned?'photographed-road':'paved-road';
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{roadRain:rainfall,roadClock:clock,roadRipple:fine,roadMirror:reflection.map,mirrorAmount:reflection.amount,mirrorMatrix:reflection.matrix});
    shader.vertexShader='varying vec2 roadXZ; varying vec4 roadProjection; uniform mat4 mirrorMatrix;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvec4 roadWorld=modelMatrix*vec4(position,1.);roadXZ=roadWorld.xz;roadProjection=mirrorMatrix*roadWorld;');
    shader.fragmentShader='varying vec2 roadXZ; varying vec4 roadProjection; uniform sampler2D roadMirror; uniform float roadRain,roadClock,roadRipple,mirrorAmount;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        float film=0.;
        if(roadRain>0.){
          float contour=sin(roadXZ.x*.15+sin(roadXZ.y*.075)*1.7)*.55+cos(roadXZ.y*.19+roadXZ.x*.034)*.3+sin(roadXZ.x*.43-roadXZ.y*.27)*.15;
          film=smoothstep(.66-roadRain*.42,.94-roadRain*.42,contour)*roadRain;
          diffuseColor.rgb*=1.-.52*film;
        }`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.065,film);')
      .replace('#include <normal_fragment_maps>',`${scanned?ShaderChunk.normal_fragment_maps:pavedNormals}
        if(film>.01){
          vec3 up=normalize(mat3(viewMatrix)*vec3(0.,1.,0.));
          normal=normalize(mix(normal,up,film*.85));
          if(roadRipple>.5){
            vec2 cell=floor(roadXZ*2.4);
            float seed=fract(sin(dot(cell,vec2(127.1,311.7)))*4375.5);
            vec2 delta=fract(roadXZ*2.4)-.5;
            float phase=fract(roadClock*1.7+seed),dist=length(delta);
            float wave=cos((dist-phase*.55)*74.)*exp(-abs(dist-phase*.55)*17.)*(1.-phase);
            vec2 slope=delta/max(.04,dist)*wave*.028*film;
            normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y));
          }
        }`)
      .replace('#include <tonemapping_fragment>',`if(film>.01 && mirrorAmount>.5 && roadProjection.w>0.){
        vec2 projected=roadProjection.xy/roadProjection.w;
        vec2 distortion=vec2(sin(roadXZ.y*7.+roadClock*2.),cos(roadXZ.x*9.-roadClock*1.4))*.00065;
        vec2 uv=projected+distortion;
        float border=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
        float nearField=1.-smoothstep(25.,80.,length(roadXZ-cameraPosition.xz));
        float fresnel=.18+.76*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,texture2D(roadMirror,clamp(uv,0.,1.)).rgb,
          film*nearField*fresnel*smoothstep(0.,.03,border));
      }
      #include <tonemapping_fragment>`);
  };
}
