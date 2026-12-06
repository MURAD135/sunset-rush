import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

const out='artifacts/v5/reference';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:process.platform==='win32'?['--use-angle=d3d11','--force_high_performance_gpu']:[]});
try{
  const scenes=[['after',process.env.GAME_URL,7]];
  if(process.env.BASELINE_URL)scenes.unshift(['before',process.env.BASELINE_URL,6]);
  for(const [label,url,quality] of scenes){
    const page=await browser.newPage({viewport:{width:1600,height:1000}}),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    await page.goto(url+'/?test');await page.waitForFunction(()=>window.__sunset);
    await page.locator('#mSet').click();await page.locator('#lg button').first().click();
    await page.locator('#driveMode button').nth(2).click();
    if(label==='after')await page.locator('#collisionDamage').click();
    await page.locator('#cS').click();
    assert.match(await page.locator('.developer-credit').innerText(),/تطوير اللعبة\s+Murad Adnan Khayoon/);
    await page.screenshot({path:out+'/'+label+'-menu.jpg',quality:90});
    await page.locator('#mGar').click();
    await page.locator('#tb button').nth(3).click();await page.locator('#wx button').nth(2).click();
    await page.locator('#start').click();
    await page.evaluate(q=>{
      __sunset.quality(q);__sunset.step(182);__sunset.step(80,{g:1});
      __sunset.environment(12);__sunset.render();
    },quality);
    const diagnostics=await page.evaluate(()=>__sunset.diagnostics());
    assert.equal(diagnostics.quality,label==='after'?'Next-Gen':'Cinematic');
    await page.screenshot({path:out+'/'+label+'-road.jpg',quality:90});
    await page.evaluate(()=>{
      for(let i=0;i<6&&__sunset.presentation().cameraMode!==3;i++){__sunset.camera();__sunset.present(1,0);}
      __sunset.step(45,{g:1});__sunset.present(1,.1);__sunset.render();
    });
    await page.screenshot({path:out+'/'+label+'-cockpit.jpg',quality:90});
    if(label==='after'){
      await page.locator('#psb').click();assert.ok(await page.locator('#pitRepair').isVisible());
      assert.ok(await page.locator('#pitRepair').isDisabled());
    }
    assert.deepEqual(errors,[]);await page.close();
  }
  console.log('Bilingual credit, wet race, cockpit and paused damage controls passed.');
}finally{await browser.close()}
