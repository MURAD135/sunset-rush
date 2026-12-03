import * as T from 'three';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';

// Project a locally tangent reflection onto near-field water. Distant road
// falls back to the prefiltered sky as the grade departs from this plane.
export function roadReflection(){
  const matrix={value:new T.Matrix4()},map={value:null},amount={value:0};
  const normal=new T.Vector3(),axis=new T.Vector3(0,0,1),inverse=new T.Matrix4();
  let mirror,elapsed=0;
  function update(renderer,scene,camera,dt,enabled,x,z,height,hidden){
    if(!enabled){amount.value=0;return;}
    elapsed+=dt;
    if(amount.value&&elapsed<1/30)return;
    elapsed=0;
    mirror??=new Reflector(new T.PlaneGeometry(1,1),{textureWidth:768,textureHeight:480,clipBias:.0008});
    normal.set((height(x-1,z)-height(x+1,z))*.5,1,(height(x,z-1)-height(x,z+1))*.5).normalize();
    mirror.position.set(x,height(x,z)+.07,z);mirror.quaternion.setFromUnitVectors(axis,normal);
    mirror.updateMatrixWorld();camera.updateMatrixWorld();
    const visible=hidden.filter(object=>object.visible);
    for(const object of visible)object.visible=false;
    try{mirror.onBeforeRender(renderer,scene,camera);}
    finally{for(const object of visible)object.visible=true;}
    matrix.value.copy(mirror.material.uniforms.textureMatrix.value).multiply(inverse.copy(mirror.matrixWorld).invert());
    map.value=mirror.getRenderTarget().texture;amount.value=1;
  }
  return {matrix,map,amount,update};
}
