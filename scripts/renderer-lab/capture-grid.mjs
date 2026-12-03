import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';

// Inject only into the local development test page. Transport typed arrays
// with their native precision, sharing geometry and materials across instances.
function capture(scene,camera){
  const geometry={},materials={},textures={},meshes=[],lights=[];
  const color=c=>c?.toArray(),position=o=>o.matrixWorld.elements.slice(12,15);
  function encode(buffer){
    const a=new Uint8Array(buffer.buffer,buffer.byteOffset,buffer.byteLength);
    let str='';for(let i=0;i<a.length;i+=8192)str+=String.fromCharCode(...a.subarray(i,i+8192));
    return {data:btoa(str),type:buffer.constructor.name};
  }
  function captureMap(tex){
    if(!tex||(!tex.image?.width)||tex.isCubeTexture||tex.isDataTexture)return;
    if(!textures[tex.uuid]){
      const canvas=document.createElement('canvas'),scale=Math.min(1,1024/Math.max(tex.image.width,tex.image.height));
      canvas.width=Math.max(1,Math.round(tex.image.width*scale));canvas.height=Math.max(1,Math.round(tex.image.height*scale));
      canvas.getContext('2d').drawImage(tex.image,0,0,canvas.width,canvas.height);
      textures[tex.uuid]={image:canvas.toDataURL('image/png'),repeat:tex.repeat.toArray(),flipY:tex.flipY,
        wrapS:tex.wrapS,wrapT:tex.wrapT,srgb:tex.encoding===3001};
    }
    return tex.uuid;
  }
  scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
  scene.traverseVisible(o=>{
    if(o.isLight){
      const l={type:o.type,color:color(o.color),intensity:o.intensity,position:position(o),target:o.target&&position(o.target),
        ground:color(o.groundColor),distance:o.distance,angle:o.angle,penumbra:o.penumbra,shadow:o.castShadow};
      if(o.shadow){const c=o.shadow.camera;l.shadowSize=o.shadow.mapSize.x;l.bounds=[c.left,c.right,c.top,c.bottom,c.near,c.far];}
      lights.push(l);return;
    }
    if(!o.isMesh||o.material?.isShaderMaterial||Array.isArray(o.material)||!o.geometry.attributes.normal)return;
    const g=o.geometry,m=o.material;
    if(!geometry[g.uuid]){
      const attributes={};
      for(const key of ['position','normal','uv','color']){
        const a=g.attributes[key];if(a)attributes[key]={...encode(a.array),itemSize:a.itemSize,normalized:a.normalized};
      }
      geometry[g.uuid]={attributes,index:g.index&&encode(g.index.array)};
    }
    if(!materials[m.uuid]){
      materials[m.uuid]={base:color(m.color),emissive:color(m.emissive),emissiveIntensity:m.emissiveIntensity,
        unlit:m.isMeshBasicMaterial,roughness:m.roughness??.87,metalness:m.metalness??0,
        transparent:m.transparent,opacity:m.opacity,depthWrite:m.depthWrite,side:m.side,vertexColors:!!m.vertexColors,
        map:captureMap(m.map),normalMap:captureMap(m.normalMap),normalScale:m.normalScale?.toArray()};
    }
    meshes.push({geometry:g.uuid,material:m.uuid,matrix:o.matrixWorld.toArray(),cast:o.castShadow,receive:o.receiveShadow,
      instances:o.isInstancedMesh?encode(o.instanceMatrix.array.slice(0,o.count*16)):null});
  });
  return {geometry,materials,textures,meshes,lights,camera:{matrix:camera.matrixWorld.toArray(),fov:camera.fov,near:camera.near,far:camera.far},
    fog:{color:color(scene.fog.color),near:scene.fog.near,far:scene.fog.far}};
}
const out='artifacts/engine-lab';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-angle=d3d11','--force_high_performance_gpu']});
try{
  const page=await browser.newPage({viewport:{width:2560,height:1600}});
  await page.route('**/src/game.js*',async route=>{
    const response=await route.fetch(),source=await response.text(),anchor='window.__sunset={';
    if(!source.includes(anchor))throw Error('Missing development test interface');
    await route.fulfill({response,body:source.replace(anchor,anchor+'captureGrid:()=>('+capture.toString()+')(sc,cam),')});
  });
  await page.goto(process.env.GAME_URL+'/?test');await page.waitForFunction(()=>window.__sunset);
  await page.locator('#mSet').click();await page.locator('#driveMode button').nth(2).click();await page.locator('#cS').click();
  await page.locator('#mGar').click();await page.locator('#tb button').nth(3).click();
  await page.locator('#tz button').nth(1).click();await page.locator('#gm').click();
  await page.locator('#mEvents').click();await page.locator('#stormCup').click();
  await page.evaluate(()=>{__sunset.quality(7);__sunset.step(184);__sunset.step(74,{g:1});__sunset.environment(14);__sunset.render();});
  const snapshot=await page.evaluate(()=>__sunset.captureGrid());
  if(snapshot.meshes.length<40||!snapshot.lights.some(l=>l.type==='SpotLight'))throw Error('Incomplete storm grid capture');
  await writeFile(out+'/grid.json',JSON.stringify(snapshot));
  await page.screenshot({path:out+'/grid-shipping.jpg',quality:92});
  console.log(snapshot.meshes.length,'mesh draws and',snapshot.lights.length,'lights captured');
}finally{await browser.close();}
