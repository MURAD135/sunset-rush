import * as T from 'three';
import {weatherStone} from './coastal-art.js';
import packed from './assets/quayside.json';

export function bakedGeometry(packed){
  const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const records=bytes(packed[0]),data=new DataView(records.buffer),pos=[],color=[];
  for(let i=0;i<records.length;i+=9){
    for(let k=0;k<3;k++)pos.push(data.getInt16(i+2*k,true)/512);
    for(let k=0;k<3;k++)color.push((records[i+6+k]/255)**2.2);
  }
  const indexed=new T.BufferGeometry();
  indexed.setAttribute('position',new T.Float32BufferAttribute(pos,3));indexed.setAttribute('color',new T.Float32BufferAttribute(color,3));
  indexed.setIndex(new T.BufferAttribute(new Uint16Array(bytes(packed[1]).buffer),1));
  const geo=indexed.toNonIndexed();indexed.dispose();geo.computeVertexNormals();
  return geo;
}
export function addQuayside(group,placements,night=false,art=false){
  const geo=bakedGeometry(packed);
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.82});
  if(art)weatherStone(geo,mat);
  mat.onBeforeCompile=s=>{
    s.uniforms.litWindows={value:night?1:0};
    s.vertexShader='varying vec3 masonry;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nmasonry=position;');
    s.fragmentShader='varying vec3 masonry; uniform float litWindows;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float grain=fract(sin(dot(floor(masonry*28.),vec3(8.73,41.21,19.43)))*4375.12);
      float stain=smoothstep(0.,1.8,masonry.y);
      diffuseColor.rgb*=mix(.82,1.,stain)*(.94+.06*grain);`).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      if(vColor.b>vColor.r*1.55 && vColor.g>vColor.r*1.6 && abs(vColor.b-vColor.g)<vColor.g*.07)
        totalEmissiveRadiance+=vec3(.62,.31,.105)*litWindows;`);
  };
  let wing;
  for(const [index,[x,y,z,angle,scale=1]] of placements.entries()){
    if(index&&!wing){wing=new T.BufferGeometry();for(const [name,attr] of Object.entries(geo.attributes))wing.setAttribute(name,attr);wing.setDrawRange(0,packed[2]);}
    const building=new T.Mesh(index?wing:geo,mat);building.name='Port Exchange';building.position.set(x,y,z);
    building.rotation.y=angle;building.scale.setScalar(scale);building.castShadow=true;building.receiveShadow=true;group.add(building);
  }
}
