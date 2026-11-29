import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:process.platform==='win32'?['--use-angle=d3d11']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));const url=(process.env.GAME_URL||'http://127.0.0.1:5173')+'/?test';
 await page.goto(url);await page.waitForFunction(()=>window.__sunset);
 async function finishRace(){
  await page.evaluate(()=>{
    const g=__sunset;g.step(185);
    for(let i=0;i<18000;i++){
      const p=g.state();if(p.state==='done')break;
      const q=g.aim(.13),desired=Math.atan2(q[0]-p.x,q[1]-p.z),err=Math.atan2(Math.sin(desired-p.heading),Math.cos(desired-p.heading));
      const steer=Math.max(-1,Math.min(1,err*3));
      g.step(1,{g:p.speed<32?1:0,l:Math.max(0,steer),r:Math.max(0,-steer)});
    }
    g.step(120);g.render();
  });assert.ok(await page.locator('#end').isVisible());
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
 for(let i=0;i<3;i++){
   await finishRace();assert.equal((await saved()).stats.r,i+1);
   if(i===2){
     const before=await page.evaluate(()=>({time:__sunset.state().time,s:__sunset.save().stats.r,coins:__sunset.save().coins}));
     await page.locator('#watchReplay').click();
     await page.evaluate(()=>{for(let i=0;i<12;i++)__sunset.tick(.1);__sunset.render()});
     assert.ok(await page.locator('#exitReplay').isVisible());
     await page.locator('#exitReplay').click();
     assert.deepEqual(await page.evaluate(()=>({time:__sunset.state().time,s:__sunset.save().stats.r,coins:__sunset.save().coins})),before);
   }
   if(i<2)await page.locator('#again').click();
 }
 await page.locator('#again').click();await page.evaluate(()=>__sunset.flush());await page.reload();
 await page.waitForFunction(()=>window.__sunset);await page.locator('#mEvents').click();
 assert.ok(await page.locator('#cupStart').isDisabled());assert.match(await page.locator('#cupStatus').innerText(),/3\/3/);
 assert.ok(await page.locator('#alpineCup').isEnabled());assert.ok(await page.locator('#enduranceCup').isDisabled());
 await page.locator('#alpineCup').click();await finishRace();assert.equal((await saved()).stats.r,4);
 assert.deepEqual(errors,[]);console.log('Calendar passed: time trial, drift, full cup, idempotent rewards, durable completion.');
}finally{await browser.close()}
