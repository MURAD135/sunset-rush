import * as T from 'three';
import {instancedBoxes} from './graphics.js';

// Static poles stay visible along the whole circuit. Only the two closest
// pools illuminate moving bodywork, road normals and the puddle reflection.
export function installStreetLights(scene){
  const lights=Array.from({length:2},()=>{
    const light=new T.PointLight(0xffce91,0,30,1);
    light.visible=false;scene.add(light);return light;
  });
  let positions=[];
  function build(group,sites){
    positions=sites;
    const poles=[],lenses=[],feet=[];
    for(const {x,y,z} of sites){
      poles.push({x,y:y+3.35,z,w:.15,h:6.7,d:.15});
      feet.push({x,y:y+.35,z,w:.36,h:.7,d:.36});
      lenses.push({x,y:y+6.8,z,w:.85,h:.18,d:.57});
    }
    if(!sites.length)return;
    instancedBoxes(group,new T.MeshStandardMaterial({color:0x52616c,roughness:.48,metalness:.48}),poles);
    instancedBoxes(group,new T.MeshStandardMaterial({color:0x9e988d,roughness:.89}),feet);
    instancedBoxes(group,new T.MeshBasicMaterial({color:0xffdda0}),lenses);
  }
  function update(x,z,enabled){
    let first,second,d1=Infinity,d2=Infinity,d3=Infinity;
    if(enabled)for(const site of positions){
      const d=(site.x-x)**2+(site.z-z)**2;
      if(d<d1){d3=d2;d2=d1;second=first;d1=d;first=site;}
      else if(d<d2){d3=d2;d2=d;second=site;}
      else if(d<d3)d3=d;
    }
    for(let i=0;i<2;i++){
      const site=i===0?first:second,d=i===0?d1:d2,light=lights[i];
      // Keep the shader light count constant as a car passes from one pool to the next.
      light.visible=!!site;
      if(!light.visible)continue;
      light.position.set(site.x,site.y+6.4,site.z);
      // Fade the outgoing pool before the next lamp takes its slot.
      const edge=Math.max(0,Math.min(1,(Math.sqrt(d3)-Math.sqrt(d))/4));
      light.intensity=2.8*Math.max(0,Math.min(1,(900-d)/400))*edge*edge*(3-2*edge);
    }
  }
  return {build,update};
}
