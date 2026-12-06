import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const dynamic=process.argv.includes('--dynamic');
const output=dynamic?'artifacts/dynamic/':'artifacts/handling/';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-angle=d3d11','--force_high_performance_gpu']});
try{
 for(const run of dynamic?['dynamic-dry','dynamic-wet']:['sport-dry','sport-wet','arcade-dry']){
  const [profile,surface]=run.split('-'),wet=surface==='wet',errors=[];
  const p=await browser.newPage({viewport:{width:2560,height:1600}});
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
  await p.route('**/src/game.js*',async route=>{
    const response=await route.fetch(),body=await response.text();
    await route.fulfill({response,body:body.replace('function race(dt){',`function race(dt){
     if(window.times&&state==='go'){
      const t=Math.atan2(P.z,P.x),aware=handling?.name==='dynamic';
      const q=cl(t+(aware?Math.max(12,.62*P.v)/rad(t):.125)),a=wrapAngle(Math.atan2(q[0]-P.x,q[1]-P.z)-P.th);
      let target=wxs?28:32;
      if(aware)for(let n=0;n<=8;n++){
        const u=n*.05,l=cl(t+u-.025),r=cl(t+u+.025);
        const radius=Math.hypot(r[0]-l[0],r[1]-l[1])/Math.max(.0001,Math.abs(wrapAngle(r[2]-l[2])));
        target=Math.min(target,Math.sqrt((wxs?.8:1)*(6.1*radius+8*u*rad(t))));
      }
      const steer=clamp(a*2.65,-1,1);
      K.g=P.v<target?1:.24;K.b=P.v>target+(aware?.4:3)?.51:0;K.l=Math.max(0,steer);K.r=Math.max(0,-steer);
     }`).replace('frameMetrics.add(elapsed*1000','if(window.times&&state==="go")window.times.push(elapsed*1000);frameMetrics.add(elapsed*1000')
      .replace('window.__sunset={','window.__sunset={cfg:()=>[handling?.name,wxs,LAPS,hits,ty,trk],')});
  });
  await p.goto(process.env.GAME_URL+'/?test#'+(dynamic?'dynamic':'handling'));await p.waitForFunction(()=>window.__sunset);
  await p.selectOption('#gtMode',profile);
  await p.evaluate(wet=>{
    document.querySelectorAll('#lp button')[0].click();document.querySelectorAll('#wx button')[Number(wet)].click();
    __sunset.quality(7);__sunset.start();
  },wet);
  await p.waitForFunction(()=>!__sunset.diagnostics().loading);
  const config=await p.evaluate(()=>{
    const gl=document.querySelector('#c').getContext('webgl2');
    if(!/NVIDIA/.test(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)))throw Error('GPU');
   const d=__sunset.diagnostics();window.times=[];__sunset.manual(false);return [__sunset.cfg(),d.canvas,d.auto,d.quality];
  });
  console.log(run,config);assert.deepEqual(config,[[profile,+wet,2,0,0,10],[2560,1600],false,'Next-Gen']);
  for(let i=0;i<72;i++){
   await p.waitForTimeout(4000);
   const status=await p.evaluate(()=>{const s=__sunset.state();return {lap:s.lap,t:s.time,v:s.speed,cum:s.cum,finish:s.finish,hit:__sunset.cfg()[3]}});
   if(i%5===0)console.log(run,status);
   if(status.finish)break;
  }
  const result=await p.evaluate(()=>{
   const s=__sunset.state(),f=window.times.filter(n=>n>0).sort((a,b)=>a-b),mean=f.reduce((a,b)=>a+b,0)/f.length;
   return {laps:s.laps,finish:s.finish,frames:f.length,mean,fps:1000/mean,p95:f[Math.floor(f.length*.95)],p99:f[Math.floor(f.length*.99)],worst:f.at(-1),late:f.filter(n=>n>1000/60).length,hits:__sunset.cfg()[3]};
  });
  console.log(run,result);assert.equal(result.laps.length,2);assert.ok(result.finish&&result.frames>1000);assert.deepEqual(errors,[]);
  await writeFile(output+'verification-'+run+'.json',JSON.stringify(result,null,2));await p.close();
 }
}finally{await browser.close()}
