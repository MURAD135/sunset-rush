// Fixed geometry/material capture of the actual seven-car night grid. The
// custom r128 water, rain, mirror and paint-probe passes remain shipping-only.
export async function loadGrid(T,scene,camera){
  const data=await (await fetch('/grid.json')).json();
  function typed(a){
    const bytes=Uint8Array.from(atob(a.data),c=>c.charCodeAt(0));
    return new globalThis[a.type](bytes.buffer);
  }
  const tex=new Map(),materials=new Map(),geometries=new Map();
  await Promise.all(Object.entries(data.textures).map(async([key,t])=>{
    const texture=await new T.TextureLoader().loadAsync(t.image);
    texture.flipY=t.flipY;texture.repeat.fromArray(t.repeat);texture.wrapS=t.wrapS;texture.wrapT=t.wrapT;
    if(t.srgb)texture.colorSpace=T.SRGBColorSpace;
    tex.set(key,texture);
  }));
  for(const [key,m] of Object.entries(data.materials)){
    const mat=m.unlit?new T.MeshBasicMaterial():new T.MeshStandardMaterial();
    if(m.base)mat.color.fromArray(m.base);mat.map=tex.get(m.map)||null;
    if(!m.unlit){
      mat.metalness=m.metalness;mat.roughness=m.roughness;mat.normalMap=tex.get(m.normalMap)||null;
      if(m.normalScale)mat.normalScale.fromArray(m.normalScale);
      if(m.emissive){mat.emissive.fromArray(m.emissive);mat.emissiveIntensity=m.emissiveIntensity??1;}
    }
    Object.assign(mat,{opacity:m.opacity,transparent:m.transparent,depthWrite:m.depthWrite,side:m.side,vertexColors:m.vertexColors});
    materials.set(key,mat);
  }
  for(const [key,g] of Object.entries(data.geometry)){
    const geo=new T.BufferGeometry();
    for(const [name,a] of Object.entries(g.attributes))geo.setAttribute(name,new T.BufferAttribute(typed(a),a.itemSize,a.normalized));
    if(g.index)geo.setIndex(new T.BufferAttribute(typed(g.index),1));geometries.set(key,geo);
  }
  for(const m of data.meshes){
    const geo=geometries.get(m.geometry),mat=materials.get(m.material);
    const instances=m.instances&&typed(m.instances);
    const mesh=instances?new T.InstancedMesh(geo,mat,instances.length/16):new T.Mesh(geo,mat);
    if(instances){mesh.instanceMatrix.array.set(instances);mesh.instanceMatrix.needsUpdate=true;}
    mesh.matrixAutoUpdate=false;mesh.matrix.fromArray(m.matrix);mesh.castShadow=m.cast;mesh.receiveShadow=m.receive;scene.add(mesh);
  }
  for(const l of data.lights){
    const light=new T[l.type]();light.color.fromArray(l.color);light.intensity=l.intensity*Math.PI;
    light.position.fromArray(l.position);
    if(l.target){light.target.position.fromArray(l.target);scene.add(light.target);}
    if(l.ground)light.groundColor.fromArray(l.ground);
    if(l.angle!=null){light.angle=l.angle;light.penumbra=l.penumbra;}
    if(l.distance!=null){light.distance=l.distance;light.decay=1;}
    light.castShadow=l.shadow;
    if(l.shadow){light.shadow.mapSize.set(l.shadowSize,l.shadowSize);const c=light.shadow.camera;
      if(c.isOrthographicCamera)[c.left,c.right,c.top,c.bottom,c.near,c.far]=l.bounds;c.updateProjectionMatrix();}
    scene.add(light);
  }
  const fog=new T.Color().fromArray(data.fog.color);scene.background=fog;scene.fog=new T.Fog(fog,data.fog.near,data.fog.far);
  camera.fov=data.camera.fov;camera.near=data.camera.near;camera.far=data.camera.far;camera.updateProjectionMatrix();
  const matrix=new T.Matrix4().fromArray(data.camera.matrix);matrix.decompose(camera.position,camera.quaternion,camera.scale);
  const heading=camera.quaternion.clone();
  return a=>{camera.quaternion.copy(heading);camera.rotateY(Math.sin(a)*.023);};
}
