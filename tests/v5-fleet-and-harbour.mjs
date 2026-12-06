import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

const out='artifacts/v5/fleet';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:process.platform==='win32'?['--use-angle=d3d11','--force_high_performance_gpu']:[]});
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&/shader|WebGL|THREE/.test(m.text()))errors.push(m.text());});
  await page.goto(process.env.GAME_URL+'/?test');await page.waitForFunction(()=>window.__sunset);
  await page.locator('#mGar').click();
  await page.evaluate(()=>__sunset.quality(7));
  const models=['gt','hyper','rally','berlinetta','tourer','sportback','muscle','electric'];
  const balance=await page.evaluate(()=>__sunset.save().coins);
  for(const [i,id] of models.entries()){
    await page.locator('#cs button').nth(i).click();
    await page.evaluate(()=>{__sunset.tick(.02);__sunset.render();});
    assert.equal(await page.evaluate(()=>__sunset.state().car),i);
    await page.screenshot({path:out+'/'+id+'.jpg',quality:90});
  }
  await page.locator('#tryCar').click();
  await page.evaluate(()=>{__sunset.step(150,{g:1});__sunset.render();});
  assert.ok(await page.evaluate(()=>__sunset.state().speed)>4);
  await page.locator('#psb').click();await page.locator('#pzG').click();
  assert.equal(await page.evaluate(()=>__sunset.save().coins),balance);
  await page.locator('#tb button').nth(3).click();await page.locator('#tz button').nth(1).click();
  await page.locator('#gm').click();await page.locator('#mEvents').click();await page.locator('#event-harbour').click();
  const move=await page.evaluate(()=>{
    const g=__sunset,from=g.state();
    for(let i=0;i<12&&Math.abs(g.state().x-from.x)<78;i++)g.step(45,{g:1});
    g.render();
    const to=g.state();return {distance:Math.hypot(to.x-from.x,to.z-from.z),lap:to.lap};
  });
  assert.ok(move.distance>65,JSON.stringify(move));assert.equal(move.lap,0);
  await page.screenshot({path:out+'/harbour.jpg',quality:90});
  await page.locator('#psb').click();await page.locator('#pzG').click();await page.locator('#gm').click();
  await page.locator('#mEvents').click();await page.locator('#stormCup').click();
  await page.evaluate(()=>{__sunset.step(250,{g:1});__sunset.render()});
  assert.equal(await page.evaluate(()=>__sunset.state().results.length),7);
  assert.equal(await page.evaluate(()=>__sunset.profile().session.weather),0);
  for(const [quality,label] of [[4,'extreme'],[7,'next-gen']]){
    await page.evaluate(q=>{__sunset.quality(q);__sunset.environment(14);__sunset.present(1,0);__sunset.render()},quality);
    await page.screenshot({path:out+'/night-grid-'+label+'.jpg',quality:94});
  }
  await page.locator('#psb').click();await page.locator('#pzG').click();
  await page.locator('#start').click();
  assert.equal(await page.evaluate(()=>__sunset.state().results.length),5);
  assert.deepEqual(errors,[]);
  console.log('Eight garage models, unfunded electric drive, district travel, seven-car storm grid and restoration passed.');
}finally{await browser.close();}
