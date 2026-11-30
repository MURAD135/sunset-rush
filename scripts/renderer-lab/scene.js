const mode=new URLSearchParams(location.search).get('mode');
const uncapped=new URLSearchParams(location.search).get('pacing')==='uncapped';
import {distribution,sustained} from '/timing.js';
const T=await import(mode==='webgl'?'/three.module.js':'/three.webgpu.js');
if(T.REVISION!=='187')throw Error('Unexpected Three revision '+T.REVISION);
const renderer=mode==='webgl'?new T.WebGLRenderer({antialias:true}):new T.WebGPURenderer({antialias:true,trackTimestamp:uncapped});
if(mode!=='webgl'){await renderer.init();if(!renderer.backend.isWebGPUBackend)throw Error('WebGPU fell back to WebGL');}
renderer.setPixelRatio(1);renderer.setSize(innerWidth,innerHeight);document.body.append(renderer.domElement);
const adapter=mode==='webgl'?renderer.getContext().getParameter(renderer.getContext().getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL):renderer.backend.device.adapterInfo;
const gpu=typeof adapter==='string'?adapter:[adapter.vendor,adapter.architecture,adapter.description].join(' ');
if(!gpu.trim()||/swiftshader|llvmpipe|software|basic render|warp/i.test(gpu))throw Error('Hardware adapter required');
renderer.shadowMap.enabled=true;
renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(48,innerWidth/innerHeight,.1,400);
scene.background=new T.Color(0xb9d9e0);scene.fog=new T.FogExp2(0xb9d9e0,.01);
const grid=new URLSearchParams(location.search).has('grid');
let trackCamera;
if(grid){const {loadGrid}=await import('/grid.js');trackCamera=await loadGrid(T,scene,camera);}
else {
const data=await (await fetch('/src/assets/fastback.json')).json(),meshes=new T.Group();
for(const [name,part] of Object.entries(data)){
 const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(part.p.map(v=>v/10000),3));geom.setIndex(part.i);geom.computeVertexNormals();
 const material=new T.MeshStandardMaterial({color:name==='shell'||name==='roof'?0x277780:0x262d31,metalness:.4,roughness:.28,side:T.DoubleSide});
 const panel=new T.Mesh(geom,material);panel.castShadow=true;meshes.add(panel);
}
for(let i=0;i<40;i++){const car=meshes.clone();car.position.set((i%5-2)*3,0,(Math.floor(i/5)-3)*6);scene.add(car);}
const road=new T.Mesh(new T.PlaneGeometry(160,160),new T.MeshStandardMaterial({color:0x595752,roughness:.78}));
road.rotation.x=-Math.PI/2;road.receiveShadow=true;scene.add(road);
scene.add(new T.HemisphereLight(0xdceefb,0x80756c,2));
const sun=new T.DirectionalLight(0xffd9a5,3);sun.position.set(6,12,5);scene.add(sun);
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-35,right:35,top:35,bottom:-35});sun.shadow.camera.updateProjectionMatrix();
}
const compileStart=performance.now();await renderer.compileAsync(scene,camera);const prepareMs=performance.now()-compileStart;
function render(a){
 if(grid)trackCamera(a);else{camera.position.set(26*Math.sin(a),10,26*Math.cos(a));camera.lookAt(0,0,0);}
 renderer.render(scene,camera);
}
let measurements;
if(uncapped){
  measurements=await sustained(render,renderer,mode==='webgpu');
}else{
  const frames=[];let last=0;
  for(let frame=0;frame<=720;frame++){
    const t=await new Promise(requestAnimationFrame);
    if(frame>120)frames.push(t-last);
    render(frame*.009);last=t;
  }
  measurements={frames:frames.length,presentation:distribution(frames)};
}
if(grid)trackCamera(0);else{camera.position.set(16,9,27);camera.lookAt(0,0,0);}renderer.render(scene,camera);
window.result={mode,revision:T.REVISION,adapter:gpu,prepareMs,backend:mode==='webgl'?'WebGL2':'WebGPU',
  width:renderer.domElement.width,height:renderer.domElement.height,...measurements};
