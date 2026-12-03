import * as T from 'three';
import {surfaceTexture} from './terrain-material.js';
import berth from './assets/berth.json';
import promenade from './assets/promenade.json';
import kit from './assets/landscape.json';
import {bakedGeometry} from './quayside.js';
import ormUrl from './assets/surface-orm.png?inline';

export function surfaceMap(){
  return surfaceTexture(ormUrl);
}
export function addFerry(group,life,x,level,z,heading,night){
  const vessel=new T.Group();
  buildLandscape(vessel,{ferry:[[0,0,0,0,1]]},null,night);
  vessel.position.set(x,level,z);vessel.rotation.order='YXZ';vessel.rotation.y=heading;
  group.add(vessel);life.ferry=vessel;life.ferryLevel=level;
}
export function buildLandscape(group,sites,cliff=null,night=false){
  const transform=new T.Object3D(),orm=surfaceMap();
  for(const [name,placements] of Object.entries(sites)){
    if(!placements.length)continue;
    const geo=bakedGeometry(kit[name]||promenade[name]||berth[name]),pos=geo.attributes.position,normal=geo.attributes.normal,uv=[];
    for(let i=0;i<pos.count;i++){
      const up=Math.abs(normal.getY(i))>.65;
      uv.push((up||Math.abs(normal.getZ(i))>.5?pos.getX(i):pos.getZ(i))*.34,(up?pos.getZ(i):pos.getY(i))*.34);
    }
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('uv2',geo.attributes.uv);
    const mat=name==='bluff'&&cliff?cliff.clone():new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.96,aoMap:orm,aoMapIntensity:.45,roughnessMap:orm});
    mat.vertexColors=true;
    if(name==='terminal'||name==='ferry'){
      if(cliff){mat.normalMap=cliff.normalMap;mat.normalScale.set(.12,.12);}
      mat.onBeforeCompile=s=>{
        s.uniforms.terminalLights={value:night?1:0};
        s.fragmentShader='uniform float terminalLights;\n'+s.fragmentShader
          .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nfloat windowMask=step(vColor.r*2.6,vColor.b)*step(vColor.g*1.29,vColor.b);roughnessFactor=mix(roughnessFactor,.16,windowMask);')
          .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(.63,.33,.14)*terminalLights*windowMask;');
      };
    }
    if(name==='works'){
      mat.metalness=.76;mat.metalnessMap=orm;
      mat.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor*=step(vColor.r*1.23,vColor.b);');};
    }
    geo.computeBoundingBox();
    const cells=new Map();
    for(const site of placements){
      const key=Math.floor(site[0]/96)+','+Math.floor(site[2]/96);
      if(!cells.has(key))cells.set(key,[]);cells.get(key).push(site);
    }
    for(const instances of cells.values()){
      // r128 tests the geometry bounds, so instances in a cell share buffers but own their bounds.
      const cell=new T.BufferGeometry(),bounds=new T.Box3();
      for(const [key,attribute] of Object.entries(geo.attributes))cell.setAttribute(key,attribute);
      const batch=new T.InstancedMesh(cell,mat,instances.length);
      instances.forEach(([x,y,z,heading,scale],i)=>{
        transform.position.set(x,y,z);transform.rotation.y=heading;transform.scale.setScalar(scale);transform.updateMatrix();batch.setMatrixAt(i,transform.matrix);
        bounds.union(geo.boundingBox.clone().applyMatrix4(transform.matrix));
      });
      cell.boundingBox=bounds;cell.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
      batch.name='Landscape '+name;batch.frustumCulled=true;batch.castShadow=batch.receiveShadow=true;group.add(batch);
    }
  }
}

