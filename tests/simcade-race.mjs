import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:process.platform==='win32'?['--use-angle=d3d11']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto((process.env.GAME_URL||'http://127.0.0.1:5173')+'/?test');
 await page.waitForFunction(()=>window.__sunset);
 await page.locator('#mSet').click();
 await page.locator('#driveMode button').nth(2).click();
 await page.locator('#telemetry').click();
 await page.locator('#cS').click();await page.locator('#mPlay').click();
 await page.evaluate(()=>{__sunset.step(182);__sunset.step(90,{g:1});__sunset.render()});
 assert.match(await page.locator('#wheelReadout').innerText(),/FL/);
 await mkdir('artifacts/v4',{recursive:true});await page.screenshot({path:'artifacts/v4/simcade.jpg'});
 const result=await page.evaluate(()=>{
  const game=__sunset;
  let peak=0;
  for(let i=0;i<24000;i++){
   const p=game.state();if(p.state==='done')break;
   const aim=game.aim(.13),desired=Math.atan2(aim[0]-p.x,aim[1]-p.z);
   const angle=Math.atan2(Math.sin(desired-p.heading),Math.cos(desired-p.heading));
   const steer=Math.max(-1,Math.min(1,angle*2.8));peak=Math.max(peak,p.speed);
   game.step(1,{g:p.speed<32?1:.25,b:p.speed>35?.55:0,l:Math.max(0,steer),r:Math.max(0,-steer)});
  }
  game.step(100);return {peak,laps:game.state().laps,history:game.profile().recentResults,stats:game.save().stats.r};
 });
 assert.equal(result.laps.length,3);assert.equal(result.stats,1);assert.equal(result.history[0].mode,'simcade');
 await page.evaluate(()=>__sunset.flush());await page.reload();await page.waitForFunction(()=>window.__sunset);
 assert.equal(await page.evaluate(()=>__sunset.profile().recentResults[0].time),result.history[0].time);
 assert.deepEqual(errors,[]);await writeFile('artifacts/v4/simcade.json',JSON.stringify({peak:result.peak,laps:result.laps,errors},null,2));console.log(result.laps);
}finally{await browser.close()}
