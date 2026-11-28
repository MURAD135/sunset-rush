import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:process.platform==='win32'?['--use-angle=d3d11']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 for(const balance of [20,3000]){
  const ctx=await browser.newContext(); const p=await ctx.newPage();
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(balance=>{if(!localStorage.getItem('sunset-profile-a')){
    localStorage.setItem('sunset-up',JSON.stringify({u:[0,0,0,0,0],c:balance}));
    localStorage.setItem('sunset-day',new Date().toDateString());
  }},balance);
  await p.goto((process.env.GAME_URL||'http://127.0.0.1:5173')+'/?test');
  await p.waitForFunction(()=>window.__sunset);
  await p.locator('#mGar').click();
  const snapshot=()=>p.evaluate(()=>({save:__sunset.save(),session:__sunset.profile().session}));
  const before=await snapshot();
  await p.locator('#cs button').nth(7).click();
  assert.match(await p.locator('#specName').innerText(),/Electric/);
  assert.equal(await p.locator('#buyItem').isDisabled(),balance<1200);
  assert.equal(await p.locator('#start').isDisabled(),true);
  await p.locator('#sw2 button').first().click();
  await p.locator('#tryCar').click();
  await p.evaluate(()=>{__sunset.step(450,{g:1});__sunset.render()});
  const state=await p.evaluate(()=>__sunset.state());
  assert.equal(state.car,7);assert.equal(state.track,0);assert.ok(state.speed>0);
  await p.evaluate(()=>__sunset.flush());
  await p.locator('#back').click();
  let after=await snapshot();
  for(const key of ['coins','upgrades'])assert.deepEqual(after.save[key],before.save[key]);
  for(const key of ['r','xp','tc','cu','o','bt','a'])assert.deepEqual(after.save.stats[key],before.save.stats[key]);
  assert.deepEqual(after.session,before.session);
  await p.reload();await p.waitForFunction(()=>window.__sunset);
  assert.deepEqual((await snapshot()).session,before.session);
  if(balance===20){
    await p.locator('#mGar').click();
    for(const vehicle of [6,7]){
      await p.locator('#cs button').nth(vehicle).click();
      assert.ok(await p.locator('#buyItem').isDisabled());
      for(let paint=0;paint<3;paint++){
        await p.locator('#sw2 button').nth(paint).click();
        assert.ok(await p.locator('#tryCar').isEnabled());assert.ok(await p.locator('#buyItem').isDisabled());
      }
    }
    await p.locator('#tb button').nth(4).click();
    for(let upgrade=0;upgrade<5;upgrade++){
      await p.locator('#up button').nth(upgrade).click();assert.ok(await p.locator('#buyItem').isDisabled());
      assert.ok(await p.locator('#tryCar').isEnabled());assert.match(await p.locator('#quote').innerText(),/Short by/);
    }
    await p.locator('#tryCar').click();
    await p.evaluate(()=>{__sunset.step(250,{g:1});__sunset.render()});
    await p.locator('#back').click();
    assert.equal((await snapshot()).save.coins,balance);assert.deepEqual((await snapshot()).save.upgrades,before.save.upgrades);
  }
  if(balance===3000){
    await p.locator('#mGar').click();await p.locator('#cs button').nth(7).click();
    await p.locator('#buyItem').click();assert.ok(await p.locator('#buyItem').isHidden());
    after=await snapshot();assert.equal(after.save.coins,1800);assert.deepEqual(after.save.stats.cu,[7]);
    await p.locator('#sw2 button').first().click();assert.equal((await snapshot()).save.coins,1800);
    await p.locator('#buyItem').click();assert.equal((await snapshot()).save.coins,1500);
    await p.locator('#tb button').nth(4).click();await p.locator('#up button').first().click();
    assert.deepEqual((await snapshot()).save.upgrades,[0,0,0,0,0]);
    await p.locator('#buyItem').click();assert.equal((await snapshot()).save.coins,1350);
  }
  await ctx.close();
 }
 assert.deepEqual(errors,[]);console.log('PASS: funded and unfunded inspections, drive, autosave, reload, explicit purchases');
}finally{await browser.close()}
