import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

const out='artifacts/v5/promenade';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-angle=d3d11','--force_high_performance_gpu']});
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080}}),errors=[];
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/src/game.js*',async route=>{
   const res=await route.fetch();let body=await res.text();
   const anchor='window.__sunset={';assert.ok(body.includes(anchor));
   body=body.replace(anchor,anchor+`reviewView:(terminal)=>{
     let frame=car.matrixWorld.clone();
     if(terminal){
       let found;rc.traverse(o=>{if(!found&&o.name==='Landscape '+terminal)found=o;});
       if(!found)throw Error('Terminal missing');found.getMatrixAt(0,frame);frame.premultiply(found.matrixWorld);
     }
     const position=terminal==='ferry'?[18,5,16]:terminal?[13,7,22]:[2.5,1.12,-5.1],target=terminal==='ferry'?[0,2,0]:terminal?[0,5,0]:[0,.5,-1.4];
     cam.position.fromArray(position).applyMatrix4(frame);cam.lookAt(new THREE.Vector3(...target).applyMatrix4(frame));
     cam.fov=51;cam.updateProjectionMatrix();
   },`);
   await route.fulfill({response:res,body});
 });
 await page.goto(process.env.GAME_URL+'/?test');await page.waitForFunction(()=>window.__sunset);
 await page.locator('#mGar').click();await page.evaluate(()=>__sunset.quality(7));
 await page.locator('#gm').click();await page.locator('#mEvents').click();await page.locator('#event-harbour').click();
 await page.waitForFunction(()=>!__sunset.diagnostics().loading);
 const district=await page.evaluate(async()=>{
   const {harbourLayout,constrainHarbour}=await import('/src/harbour.js');
   const lots=harbourLayout(),passages=lots.filter(l=>l.footprints);
   for(const lot of passages){
     for(let z=lot.z-22;z<=lot.z+22;z+=1){if(constrainHarbour({x:lot.x,z},lots))throw Error('Passage blocked');}
     if(!constrainHarbour({x:lot.footprints[0].x,z:lot.z},lots))throw Error('Workshop lost its collider');
   }
   __sunset.step(60,{g:1});__sunset.render();
   return {passages:passages.length,traffic:__sunset.state().results.length-1};
 });
 assert.equal(district.passages,2);assert.equal(district.traffic,6);
 await page.evaluate(()=>{__sunset.reviewView('terminal');__sunset.render();});
 await page.screenshot({path:out+'/ferry-terminal.jpg',quality:94});
 await page.evaluate(()=>{__sunset.reviewView('ferry');__sunset.render();});
 await page.screenshot({path:out+'/boarding-deck.jpg',quality:95});
 await page.evaluate(()=>{__sunset.reviewView(false);__sunset.render();});
 await page.screenshot({path:out+'/gt-rear.jpg',quality:94});
 await page.locator('#psb').click();await page.locator('#pzG').click();await page.locator('#gm').click();await page.locator('#mEvents').click();await page.locator('#highlandsCup').click();
 await page.waitForFunction(()=>!__sunset.diagnostics().loading);
 await page.evaluate(()=>{__sunset.step(220,{g:1});__sunset.render();});
 const state=await page.evaluate(()=>__sunset.state());assert.equal(state.track,5);assert.equal(state.results.length,7);assert.ok(state.speed>1);
 await page.screenshot({path:out+'/highland-grid.jpg',quality:93});assert.deepEqual(errors,[]);
 console.log('Two open dock roads, six commuters, ferry terminal, GT rear and seven-car Highland Rallycross passed.');
}finally{await browser.close();}

