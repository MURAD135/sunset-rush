import * as T from 'three';
import {surfaceTexture} from './terrain-material.js';
import {sliceGeometry} from './slice-geometry.js';
import scan from './assets/coast-ledge.json';
import rockColor from './assets/golden-ledge-color.webp?inline';
import rockNormal from './assets/golden-ledge-normal.webp?inline';
import rockORM from './assets/golden-ledge-orm.webp?inline';
import asphaltColor from './assets/golden-asphalt-color.webp?inline';
import asphaltNormal from './assets/golden-asphalt-normal.webp?inline';
import asphaltORM from './assets/golden-asphalt-orm.webp?inline';

export function coastAsphalt(){
  const map=surfaceTexture(asphaltColor,true),normal=surfaceTexture(asphaltNormal),orm=surfaceTexture(asphaltORM);
  return {map,normal,orm};
}
export function addTidalShelves(group,point,width,ground){
  const geo=sliceGeometry(scan.limestone),orm=surfaceTexture(rockORM);
  geo.setAttribute('uv2',geo.attributes.uv);geo.computeBoundingBox();
  const material=new T.MeshStandardMaterial({map:surfaceTexture(rockColor,true),normalMap:surfaceTexture(rockNormal),
    aoMap:orm,roughnessMap:orm,roughness:.94,aoMapIntensity:.82});
  material.normalScale.setScalar(.72);
  const sectors=Array.from({length:12},()=>[]),pose=new T.Object3D();
  for(let sector=0;sector<12;sector++)for(let k=0;k<6;k++){
    const a=sector*Math.PI/6+k*.069+.018*Math.sin(k+sector*4.1);
    const outer=k!==4,offset=outer?width/2+20+4*Math.cos(k*3+sector):-(width/2+20);
    const [x,z,yaw]=point(a,offset);
    const scale=(outer?2.1:1.35)+.78*Math.cos(k*2.1+sector*.9);
    pose.position.set(x,outer?-.72:ground(x,z)-.25,z);
    pose.rotation.set(.08*Math.cos(a*3),yaw+k*2.24,.075*Math.sin(sector));
    pose.scale.set(scale*(1+.24*Math.cos(a)),scale*(outer?1:1.15),scale);pose.updateMatrix();
    sectors[sector].push(pose.matrix.clone());
  }
  for(const placements of sectors){
    const cell=new T.BufferGeometry(),bounds=new T.Box3();
    for(const [key,attribute] of Object.entries(geo.attributes))cell.setAttribute(key,attribute);
    cell.setIndex(geo.index);
    const batch=new T.InstancedMesh(cell,material,placements.length);
    placements.forEach((matrix,i)=>{batch.setMatrixAt(i,matrix);bounds.union(geo.boundingBox.clone().applyMatrix4(matrix));});
    cell.boundingSphere=bounds.getBoundingSphere(new T.Sphere());cell.boundingBox=bounds;
    batch.name='Golden Coast tidal shelf';batch.castShadow=batch.receiveShadow=true;group.add(batch);
  }
}
