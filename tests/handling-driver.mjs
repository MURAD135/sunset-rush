// Counterfactual driver study. Run fixed steps in the real game, without timing rendering.
import {chromium} from 'playwright';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-angle=d3d11','--force_high_performance_gpu']});
const results=[];
try{
 const p=await browser.newPage({viewport:{width:1280,height:800}});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/src/game.js*',async route=>{
  const response=await route.fetch();
  const body=(await response.text())
   .replace('harbourDrive?portTraffic:trial?[]:ai.map','harbourDrive?portTraffic:trial||window.solo?[]:ai.map')
   .replace('hits++;CB=1;shk=.18','window.logHit("rival",hit.deltaV);hits++;CB=1;shk=.18')
   .replace('hits++;CB=1;shk=.3','window.logHit("edge",Math.abs(nose)*P.v);hits++;CB=1;shk=.3')
   .replace('window.__sunset={',`window.__sunset={
    trialRun:(policy,solo,tape)=>{
     window.solo=solo;
     const events=[],inputs=[];
     let worst=0,over=0,ticks=0;
     window.logHit=(type,impact)=>events.push({type,t:P.t,angle:Math.atan2(P.z,P.x),speed:P.v,impact,slip:dynamics.slipAngle});
     function radius(t){
       const a=cl(t-.025),b=cl(t+.025);
       return Math.hypot(b[0]-a[0],b[1]-a[1])/Math.max(.0001,Math.abs(wrapAngle(b[2]-a[2])));
     }
     for(let i=0;i<60*200&&!P.fin;i++){
       if(state==='go'){
        if(tape&&ticks===tape.length)break;
        const t=Math.atan2(P.z,P.x),v=P.v,grip=wxs?.8:1;
        const aware=policy==='anticipate';
        let target=wxs?28:32;
        if(aware){
          for(let n=0;n<=8;n++){
            const ahead=n*.05;
            const safe=Math.sqrt(6.1*grip*radius(t+ahead)+2*4*grip*ahead*rad(t));
            target=Math.min(target,safe);
          }
        }
        const q=cl(t+(aware?Math.max(12,.62*v)/rad(t):.125));
        const error=wrapAngle(Math.atan2(q[0]-P.x,q[1]-P.z)-P.th);
        const steer=clamp(error*2.65,-1,1);
        const command=tape?.[ticks]??[v<target?1:.24,v>target+(aware?.4:3)?.51:0,steer];
        [K.g,K.b]=command;K.l=Math.max(0,command[2]);K.r=Math.max(0,-command[2]);
        inputs.push(command);ticks++;
        worst=Math.max(worst,Math.abs(roadOffset(P.x,P.z)));
        if(v*v/radius(t)>9.81*grip)over++;
       }
       stepSimulation(FIXED_STEP);
     }
     return {events,hits,ticks,over,worst,finish:P.fin,inputs};
    },`);
  await route.fulfill({response,body});
 });
 await p.goto(process.env.GAME_URL+'/?test#handling');await p.waitForFunction(()=>window.__sunset);
 for(const wet of [false,true]){
  let tape;
  for(const [mode,policy,solo] of [['sport','fixed',false],['sport','replay',true],['sport','fixed',true],['legacy','fixed',true],['sport','anticipate',true],['sport','anticipate',false]]){
   await p.evaluate(name=>{const picker=document.querySelector('#gtMode');picker.value=name;picker.dispatchEvent(new Event('change'));},mode);
   await p.evaluate(w=>{
     let seed=573;Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
     document.querySelectorAll('#lp button')[0].click();document.querySelectorAll('#wx button')[+w].click();
     if(__sunset.state().mode==='race')__sunset.restart();else __sunset.start();
   },wet);
   await p.waitForFunction(()=>!__sunset.diagnostics().loading);
   const data=await p.evaluate(([policy,solo,tape])=>__sunset.trialRun(policy,solo,tape),[policy,solo,policy==='replay'?tape:null]);
   if(!solo&&policy==='fixed')tape=data.inputs;
   delete data.inputs;
   const edges=data.events.filter(e=>e.type==='edge').length;
   assert.equal(data.events.length,data.hits);
   if(policy!=='replay')assert.ok(data.finish>0,'incomplete controlled study');
   results.push({wet,mode,policy,solo,edges,...data});
   console.log({wet,mode,policy,solo,edges,rivals:data.hits-edges,over:data.over,finish:data.finish});
  }
 }
 for(const wet of [false,true]){
  const rows=results.filter(row=>row.wet===wet);
  const [traffic,replay,solo,legacy,cautious,withTraffic]=rows;
  assert.deepEqual(traffic.events,replay.events);
  assert.deepEqual(traffic.events,solo.events);
  assert.ok(traffic.edges>0&&legacy.edges>0);
  assert.ok(cautious.hits===0&&withTraffic.hits===0);
 }
 assert.deepEqual(errors,[]);
 await mkdir('artifacts/handling',{recursive:true});
 await writeFile('artifacts/handling/driver.json',JSON.stringify(results,null,2));
}finally{await browser.close()}
