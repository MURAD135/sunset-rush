import * as T from 'three';
import turfColor from './assets/aerial_grass_rock-diffuse.jpg?inline';
import turfNormal from './assets/aerial_grass_rock-nor_gl.jpg?inline';
import turfArm from './assets/aerial_grass_rock-arm.jpg?inline';
import cliffColor from './assets/rock_boulder_dry-diffuse.jpg?inline';
import cliffNormal from './assets/rock_boulder_dry-nor_gl.jpg?inline';
import cliffArm from './assets/rock_boulder_dry-arm.jpg?inline';

// UVs stay continuous across adjacent road shoulder strips and terrain cells.
export function mapGround(geometry,meters){
  const p=geometry.attributes.position,uv=new Float32Array(p.count*2);
  for(let i=0;i<p.count;i++){uv[2*i]=p.getX(i)/meters;uv[2*i+1]=p.getZ(i)/meters;}
  geometry.setAttribute('uv',new T.BufferAttribute(uv,2));geometry.setAttribute('uv2',geometry.attributes.uv);
  return geometry;
}
export function terrainMaterials(theme){
  const loader=new T.TextureLoader();
  function texture(url,albedo=false){
    const tex=loader.load(url);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=8;
    if(albedo)tex.encoding=T.sRGBEncoding;return tex;
  }
  function surface(color,normal,arm,scale){
    const channels=texture(arm);
    const mat=new T.MeshStandardMaterial({map:texture(color,true),normalMap:texture(normal),roughnessMap:channels,aoMap:channels,aoMapIntensity:.68,roughness:1,side:T.DoubleSide});
    mat.normalScale.setScalar(scale);
    if(theme===3){mat.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.81,.86,.89),.77);');};}
    if(theme===2)mat.color.setHex(0xffe7cf);
    return mat;
  }
  return {grass:surface(turfColor,turfNormal,turfArm,.72),cliff:surface(cliffColor,cliffNormal,cliffArm,.9)};
}

