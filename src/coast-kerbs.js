import * as T from 'three';

// Short sloped kerbstones and capped retaining walls follow the banked road cross-section.
export function buildCoastKerbs(group,width,point,ground,cliff){
  const stone=cliff.clone();stone.vertexColors=true;stone.normalScale.setScalar(.36);
  const enamel=new T.MeshStandardMaterial({vertexColors:true,roughness:.84,
    roughnessMap:cliff.roughnessMap,normalMap:cliff.normalMap});enamel.normalScale.setScalar(.11);
  const temp=new T.Color(),sections=480;
  for(let cell=0;cell<12;cell++){
    for(const wall of [false,true]){
      const position=[],uv=[],colors=[],indices=[];
      for(const side of [-1,1])for(let j=cell*40;j<(cell+1)*40;j++){
        const a=j*Math.PI*2/sections,b=(j+.992)*Math.PI*2/sections;
        const profile=wall?[[3.84,-.09],[3.84,.37],[3.77,.40],[3.77,.48],[3.81,.51],[4.25,.51],[4.29,.47],[4.29,.40],[4.23,.37],[4.23,-.09]]
          :[[0,.022],[.12,.046],[.36,.109],[1.12,.101],[1.24,.048],[1.24,.022]];
        const first=position.length/3,shade=.93+.065*Math.sin(j*37+side);
        temp.setHex(wall?0xe5d6b2:j%2?0xb85d4b:0xe3d8c7).convertSRGBToLinear().multiplyScalar(shade);
        for(const angle of [a,b]){
          const heading=point(angle)[2],factor=1/Math.max(.55,Math.abs(Math.cos(heading+angle)));
          for(const [offset,height] of profile){
            const [x,z]=point(angle,side*(width/2+offset)*factor);
            position.push(x,ground(x,z)+height,z);uv.push(angle*53,offset*.52+height*.48);
            colors.push(temp.r,temp.g,temp.b);
          }
        }
        const n=profile.length;
        for(let k=0;k<n-1;k++){
          const i=first+k;
          if(side<0)indices.push(i,i+1,i+n,i+1,i+n+1,i+n);
          else indices.push(i,i+n,i+1,i+1,i+n,i+n+1);
        }
      }
      const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(position,3));
      geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setAttribute('uv2',geometry.attributes.uv);
      geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.setIndex(indices);geometry.computeVertexNormals();
      const item=new T.Mesh(geometry,wall?stone:enamel);item.material.side=T.DoubleSide;item.receiveShadow=true;item.castShadow=wall;group.add(item);
    }
  }
}
