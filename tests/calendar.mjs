import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import {SAVE_KEYS,decodeSave} from '../src/save-system.js';
import {cupPoints,scoreSeries} from '../src/events.js';
import {tracePage} from './ci-diagnostics.mjs';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:process.platform==='win32'?['--use-angle=d3d11']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 // Keep the test away from local midnight without replacing native timers or rAF.
 const hour=new Date().getUTCHours();
 const timezoneId=hour<6||hour>=18?'Pacific/Tarawa':'UTC';
 const page=await browser.newPage({viewport:{width:1280,height:800},timezoneId}),errors=[];
 await tracePage(page,'calendar');
 // Seed only the unclaimed missions from run #99. Reload must use the saved profile.
 await page.addInitScript(()=>{
   if(localStorage.getItem('sunset-st')===null){
     const dm={d:new Date().toDateString(),b:[0,0,0,0,0,0],ids:[1,4,2],cl:[0,0,0]};
     localStorage.setItem('sunset-st',JSON.stringify({dm}));
   }
 });
 page.on('pageerror',e=>errors.push(e.message));const url=(process.env.GAME_URL||'http://127.0.0.1:5173')+'/?test';
 await page.goto(url);await page.waitForFunction(()=>window.__sunset);
 async function finishRace(){
  const settled=await page.evaluate(()=>{
    const g=__sunset;g.step(185);
    for(let i=0;i<18000;i++){
      const p=g.state();if(p.state==='done')break;
      const q=g.aim(.13),desired=Math.atan2(q[0]-p.x,q[1]-p.z),err=Math.atan2(Math.sin(desired-p.heading),Math.cos(desired-p.heading));
      const steer=Math.max(-1,Math.min(1,err*3));
      g.step(1,{g:p.speed<32?1:0,l:Math.max(0,steer),r:Math.max(0,-steer)});
    }
    g.step(120);g.render();return g.save();
  });assert.ok(await page.locator('#end').isVisible());
  return settled;
 }
 await page.locator('#mEvents').click();await page.locator('#event-time').click();await finishRace();
 const saved=()=>page.evaluate(()=>__sunset.save());
 assert.equal((await saved()).stats.r,0);
 await page.locator('#toG').click();await page.locator('#gm').click();await page.locator('#mEvents').click();
 assert.match(await page.locator('#soloBest').innerText(),/Time trial/);
 await page.locator('#event-drift').click();await page.evaluate(()=>{__sunset.step(3700);__sunset.render();});
 assert.ok(await page.locator('#end').isVisible());assert.equal((await saved()).stats.r,0);
 await page.locator('#toG').click();await page.locator('#gm').click();await page.locator('#mEvents').click();
 await mkdir('artifacts/v4',{recursive:true});await page.screenshot({path:'artifacts/v4/calendar.jpg'});
 await page.locator('#cupStart').click();
 const rewards=({coins,stats:{r,tc,xp,lv,dm}})=>({coins,r,tc,xp,lv,dm});
 let completed;
 for(let i=0;i<3;i++){
   const prior=await saved(),result=await finishRace();assert.equal((await saved()).stats.r,i+1);
   if(i===2){
     // Read in the completion task itself, before a timer or Web Lock can run.
     completed=rewards(result);
     assert.deepEqual(prior.stats.dm.ids,[1,4,2]);
     assert.deepEqual(prior.stats.dm.cl,[0,0,0]);
     assert.deepEqual(completed.dm.cl,[1,0,1]);
     const levelBonus=completed.lv>prior.stats.lv?100*completed.lv:0;
     assert.equal(completed.coins-prior.coins,completed.tc-prior.stats.tc+levelBonus+2*150);
     const before=await page.evaluate(()=>({time:__sunset.state().time,s:__sunset.save().stats.r,coins:__sunset.save().coins}));
     await page.locator('#watchReplay').click();
     await page.evaluate(()=>{for(let i=0;i<12;i++)__sunset.tick(.1);__sunset.render()});
     assert.ok(await page.locator('#exitReplay').isVisible());
     await page.locator('#exitReplay').click();
     assert.deepEqual(await page.evaluate(()=>({time:__sunset.state().time,s:__sunset.save().stats.r,coins:__sunset.save().coins})),before);
     await page.evaluate(()=>__sunset.step(120));
     assert.deepEqual(rewards(await saved()),completed);
     assert.equal(await page.evaluate(()=>__sunset.flush()),true);
     const slots=await page.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),SAVE_KEYS);
     const {data,revision}=slots.filter(Boolean).map(raw=>decodeSave(raw)).sort((a,b)=>b.revision-a.revision)[0];
     assert.deepEqual(rewards({coins:JSON.parse(data['sunset-up']).c,stats:JSON.parse(data['sunset-st'])}),completed);
     const events=JSON.parse(data['sunset-events']),prize=80+4*cupPoints(events.places);
     assert.equal(events.places.length,3);
     assert.ok(completed.tc-prize-completed.dm.b[1]<150 && completed.tc-completed.dm.b[1]>=150);
     assert.equal(scoreSeries(events,'coast',2,events.places[2]),0);
     console.log('Settled cup', {revision,prize,coins:completed.coins,earned:completed.tc,claims:completed.dm.cl});
   }
   if(i<2)await page.locator('#again').click();
 }
 await page.locator('#again').click();await page.evaluate(()=>__sunset.flush());await page.reload();
 await page.waitForFunction(()=>window.__sunset);await page.locator('#mEvents').click();
 assert.deepEqual(rewards(await saved()),completed);
 assert.ok(await page.locator('#cupStart').isDisabled());assert.match(await page.locator('#cupStatus').innerText(),/3\/3/);
 assert.ok(await page.locator('#alpineCup').isEnabled());assert.ok(await page.locator('#enduranceCup').isDisabled());
 await page.locator('#alpineCup').click();await finishRace();assert.equal((await saved()).stats.r,4);
 assert.deepEqual(errors,[]);console.log('Calendar passed: time trial, drift, full cup, idempotent rewards, durable completion.');
}finally{await browser.close()}
