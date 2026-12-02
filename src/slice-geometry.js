import * as T from 'three';
import {unzlibSync} from 'three/examples/jsm/libs/fflate.module.js';

const decoded=new WeakMap();
export function sliceGeometry(record){
  if(!decoded.has(record)){
    const [count,indexBytes,packed]=record,bytes=unzlibSync(Uint8Array.from(atob(packed),c=>c.charCodeAt(0)));
    const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    const position=new Float32Array(count*3),normal=new Float32Array(count*3),uv=new Float32Array(count*2);
    for(let i=0;i<count;i++){
      const j=i*13;
      for(let k=0;k<3;k++){
        position[i*3+k]=data.getInt16(j+k*2,true)/5000;
        normal[i*3+k]=data.getInt8(j+6+k)/127;
      }
      uv[i*2]=data.getUint16(j+9,true)/65535;uv[i*2+1]=data.getUint16(j+11,true)/65535;
    }
    const start=count*13,indices=indexBytes===2?new Uint16Array((bytes.length-start)/2):new Uint32Array((bytes.length-start)/4);
    for(let i=0;i<indices.length;i++)indices[i]=indexBytes===2?data.getUint16(start+i*2,true):data.getUint32(start+i*4,true);
    decoded.set(record,{position,normal,uv,indices});
  }
  const {position,normal,uv,indices}=decoded.get(record),geo=new T.BufferGeometry();
  // Dents and repairs change only this vehicle's paint mesh.
  geo.setAttribute('position',new T.BufferAttribute(position.slice(),3));geo.setAttribute('normal',new T.BufferAttribute(normal.slice(),3));
  geo.setAttribute('uv',new T.BufferAttribute(uv,2));geo.setIndex(new T.BufferAttribute(indices,1));return geo;
}
