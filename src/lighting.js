import * as T from 'three';
import {RGBELoader} from 'three/examples/jsm/loaders/RGBELoader.js';
import dusk from './assets/coast-dusk.hdr?url&inline';

export function duskEnvironment(renderer){
  const bytes=Uint8Array.from(atob(dusk.slice(dusk.indexOf(',')+1)),s=>s.charCodeAt(0));
  const data=new RGBELoader().parse(bytes.buffer);
  // Pure-sky captures mirror the sky below the horizon. Bake a darker ground
  // hemisphere for car reflections and align the warm bank with the start grid.
  const row=new Uint8Array(data.width*4),shift=Math.round(data.width*.30)*4;
  for(let y=0;y<data.height;y++){
    const pixels=data.data.subarray(y*row.length,(y+1)*row.length);
    row.set(pixels);pixels.set(row.subarray(shift));pixels.set(row.subarray(0,shift),row.length-shift);
    for(let x=0;x<pixels.length;x+=4){
      const ground=y>data.height*.51;
      if(ground){pixels[x]=60;pixels[x+1]=63;pixels[x+2]=62;pixels[x+3]=126;}
      else if(pixels[x+3])pixels[x+3]--;
    }
  }
  const sky=new T.DataTexture(data.data,data.width,data.height,T.RGBAFormat,T.UnsignedByteType);
  sky.encoding=T.RGBEEncoding;sky.flipY=true;sky.needsUpdate=true;
  sky.mapping=T.EquirectangularReflectionMapping;
  const pmrem=new T.PMREMGenerator(renderer);
  const reflection=pmrem.fromEquirectangular(sky);pmrem.dispose();
  return {sky,reflection};
}

export function studio(group){
  const floor=new T.MeshStandardMaterial({color:0x232e32,metalness:.38,roughness:.32});
  const base=new T.Mesh(new T.CylinderGeometry(5.6,5.7,.14,96),floor);
  base.position.y=-.073;base.receiveShadow=true;group.add(base);
  const strip=new T.MeshBasicMaterial({color:0xffc18b});
  for(const r of [5.46,5.51]){
    const m=new T.Mesh(new T.RingGeometry(r,r+.018,120),strip);m.rotation.x=-Math.PI/2;m.position.y=.002;group.add(m);
  }
  const wall=new T.Mesh(new T.CylinderGeometry(19,19,13,96,1,true),new T.MeshStandardMaterial({color:0x293237,roughness:.7,side:T.BackSide}));
  wall.position.y=5;group.add(wall);
  const roofLight=new T.MeshBasicMaterial({color:0xf0e6cb});
  for(let i=0;i<20;i++){
    const angle=i*Math.PI/10;
    const bar=new T.Mesh(new T.BoxGeometry(4.55,.07,.1),i%5===0?strip:roofLight);
    bar.position.set(15*Math.sin(angle),2.35,15*Math.cos(angle));bar.rotation.y=angle;group.add(bar);
    const pillar=new T.Mesh(new T.BoxGeometry(.42,9,.52),floor);
    pillar.position.set(16*Math.sin(angle),4.4,16*Math.cos(angle));pillar.rotation.y=angle;group.add(pillar);
  }
}
