import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
const phase=process.argv[2];
assert.ok(['before','after'].includes(phase));
const out='artifacts/dynamic';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-angle=d3d11','--force_high_performance_gpu']});
try{
 const page=await browser.newPage({viewport:{width:2560,height:1600},deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.addInitScript(()=>{let seed=53917;Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);});
 await page.route('**/src/game.js*',async route=>{
   const res=await route.fetch(),body=await res.text(),anchor='window.__sunset={';
   assert.ok(body.includes(anchor));
   await route.fulfill({response:res,body:body.replace(anchor,anchor+`sliceView:(which)=>{
     const q=cl(-.075);const basis=new THREE.Object3D();
     basis.position.set(q[0],ground(q[0],q[1]),q[1]);basis.rotation.y=q[2];basis.updateMatrixWorld();
     const pos=which==='gt'?[3.85,1.62,5.35]:which==='drive'?[.35,2.55,-7.8]:[42,8,12];
     const target=which==='gt'?[0,.69,0]:which==='drive'?[0,.95,10]:[-3,1.2,14];
     cam.position.fromArray(pos).applyMatrix4(basis.matrixWorld);cam.lookAt(new THREE.Vector3(...target).applyMatrix4(basis.matrixWorld));
     cam.fov=which==='gt'?38:which==='drive'?60:46;cam.updateProjectionMatrix();
     return {position:cam.position.toArray(),rotation:cam.quaternion.toArray(),fov:cam.fov,car:car.position.toArray(),light:sun.position.toArray(),sun:sun.intensity,theme:thm,weather:wxs};
   },`)});
 });
 await page.goto(process.env.GAME_URL+'/?test#'+(phase==='before'?'handling':'dynamic'));await page.waitForFunction(()=>window.__sunset);
 // Keep suspension settling and the chase-camera pose identical across artwork revisions.
 await page.selectOption('#gtMode','sport');
 await page.locator('#mGar').click();await page.locator('#tb button').nth(3).click();await page.evaluate(()=>document.querySelectorAll('#tk button')[10].click());
 await page.evaluate(()=>{document.querySelector('#tz button').click();document.querySelector('#wx button').click()});
 await page.evaluate(()=>__sunset.quality(7));await page.locator('#start').click();await page.waitForFunction(()=>!__sunset.diagnostics().loading);
 const gpu=await page.evaluate(()=>{const g=document.querySelector('#c').getContext('webgl2');return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)});
 assert.match(gpu,/NVIDIA/i);await page.evaluate(()=>{__sunset.step(190);__sunset.present(1,0);__sunset.environment(12);});
 const state=await page.evaluate(()=>__sunset.state());assert.equal(state.track,10);assert.equal(state.car,0);
 await page.screenshot({path:out+'/'+phase+'-hud.jpg',quality:94});
 await page.addStyleTag({content:'body * {visibility:hidden!important} #c {visibility:visible!important}'});
 const views={};
 for(const name of ['gt','drive','coast']){
   views[name]=await page.evaluate(v=>{const view=__sunset.sliceView(v);for(let i=0;i<12;i++)__sunset.render();return view;},name);
   await page.screenshot({path:out+'/'+phase+'-'+name+'.jpg',quality:95});
 }
 if(phase==='after')assert.deepEqual(views,JSON.parse(await readFile(out+'/before.json','utf8')).views);
 assert.deepEqual(errors,[]);await writeFile(out+'/'+phase+'.json',JSON.stringify({views},null,2));
 console.log('Captured three locked GT / Golden Coast views at 2560 × 1600.');
}finally{await browser.close()}
