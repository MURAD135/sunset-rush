import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';

// Record normal presented frames and JS work without GPU timer queries or board polling.
const out='artifacts/v5/performance/terrain',browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH,args:['--use-angle=d3d11','--force_high_performance_gpu']});
try{
 const page=await browser.newPage({viewport:{width:2560,height:1600}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/src/game.js*',async route=>{
   const response=await route.fetch();let body=await response.text();
   body=body.replace('rd.render(sc,cam);frameMetrics.add','rd.render(sc,cam);if(window.startFrames)window.startFrames.push({t:n,ms:elapsed*1000,sim:simulationCpu,prep:renderStart-startCpu-simulationCpu,draw:performance.now()-renderStart,programs:rd.info.programs.length,state,angle:P.cum});frameMetrics.add');
   await route.fulfill({response,body});
 });
 await page.goto(process.env.GAME_URL+'/?test');await page.waitForFunction(()=>window.__sunset);
 await page.locator('#mSet').click();await page.locator('#driveMode button').nth(2).click();await page.locator('#cS').click();
 await page.locator('#mGar').click();await page.locator('#tb button').nth(3).click();await page.locator('#wx button').nth(2).click();await page.locator('#tz button').nth(1).click();
 await page.locator('#start').click();
 const device=await page.evaluate(()=>{const gl=document.querySelector('#c').getContext('webgl2');return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);});
 if(!/NVIDIA/i.test(device))throw Error('Physical adapter required');
 const reports=[];
 for(let i=0;i<2;i++){
   const reset=await page.evaluate(i=>{
     const g=__sunset;g.manual(true);if(!i)g.quality(7);
     window.startFrames=[];
     const t=performance.now();if(i)g.restart();else g.track(6);
     const reset=performance.now()-t;
     g.manual(false);return reset;
   },i);
   await page.keyboard.down('ArrowUp');await page.waitForTimeout(14000);await page.keyboard.up('ArrowUp');
   const sample=await page.evaluate(()=>{
     const f=window.startFrames;window.startFrames=null;
     const times=f.filter(x=>x.state==='go').map(x=>x.ms).sort((a,b)=>b-a);
     if(times.length<120||__sunset.state().time<3)throw Error('Insufficient driving sample');
     return {frames:f.length,driving:times.length,worstDriving:times[0],drivingLate:times.filter(n=>n>1000/60).length,
       spikes:f.flatMap((v,i)=>v.ms>32?[{preceding:f[i-1],frame:v}]:[]),programs:[...new Set(f.map(v=>v.programs))]};
   });
   reports.push({reset,...sample});console.log(i,reset,sample.worstDriving,sample.drivingLate);
 }
 if(errors.length)throw Error(errors.join('\n'));
 await mkdir(out,{recursive:true});await writeFile(out+'/race-start'+(process.argv.includes('--after')?'-after':'')+'.json',JSON.stringify({device,reports},null,2));
}finally{await browser.close();}

