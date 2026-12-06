import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const profile=process.argv[2]||'legacy';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-angle=d3d11','--force_high_performance_gpu']});
try{
 const p=await browser.newPage({viewport:{width:2560,height:1600}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/src/game.js*',async route=>{
   const res=await route.fetch(),body=await res.text();
   await route.fulfill({response:res,body:body.replace('window.__sunset={','window.__sunset={signals:()=>[P.t,P.v,P.steer,dynamics.yawRate,dynamics.slipAngle,cam.quaternion.y],')});
 });
 await p.goto(process.env.GAME_URL+'/?test#'+(profile==='legacy'?'gt-coast':profile==='dynamic'?'dynamic':'handling'));
 await p.waitForFunction(()=>window.__sunset);
 if(profile!=='legacy')await p.selectOption('#gtMode',profile);
 await p.evaluate(()=>{__sunset.quality(7);__sunset.start()});
 await p.waitForFunction(()=>!__sunset.diagnostics().loading);
 const sample=await p.evaluate(async()=>{
   const game=__sunset,gl=document.querySelector('#c').getContext('webgl2');
   if(!/NVIDIA/.test(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)))throw Error('Hardware adapter missing');
   game.step(190);game.manual(false);
   const frames=[],events=[],start=performance.now();
   let gas=false,steer=false,last=0,tg,ts;
   await new Promise(resolve=>{
     function frame(t){
       const [time,v,rack,yaw,slip,camera]=game.signals();
       if(last)frames.push(t-last);last=t;
       const key=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code}));
       if(!gas){gas=true;tg=time;key('keydown','KeyW');}
       if(v>.01&&!events.length)events.push({gasSteps:Math.round((time-tg)*60)});
       if(!steer&&v>=12){steer=true;ts=time;key('keydown','KeyA');}
       if(steer&&rack>.01&&events.length===1)events.push({steeringSteps:Math.round((time-ts)*60),yaw,slip,camera});
       if(steer&&time-ts>.32)key('keyup','KeyA');
       if(performance.now()-start>6000){key('keyup','KeyW');resolve();}else requestAnimationFrame(frame);
     }
     requestAnimationFrame(frame);
   });
   const d=game.diagnostics(),s=game.state();frames.sort((a,b)=>a-b);
   return {events,track:s.track,car:s.car,canvas:d.canvas,mean:frames.reduce((a,b)=>a+b,0)/frames.length,p95:frames[Math.floor(frames.length*.95)],p99:frames[Math.floor(frames.length*.99)],frames:frames.length};
 });
 assert.deepEqual(errors,[]);assert.equal(sample.track,10);assert.equal(sample.car,0);assert.deepEqual(sample.canvas,[2560,1600]);assert.equal(sample.events.length,2);
 assert.equal(sample.events[0].gasSteps,1);assert.equal(sample.events[1].steeringSteps,1);
 await mkdir('artifacts/handling',{recursive:true});
 await writeFile('artifacts/handling/track-'+profile+'.json',JSON.stringify(sample,null,2),{flag:profile==='legacy'?'wx':'w'});console.log(sample);
}finally{await browser.close()}
