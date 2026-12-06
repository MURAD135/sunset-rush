import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const dynamic=process.argv.includes('--dynamic');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-angle=d3d11','--force_high_performance_gpu']});
try{
 for(const lab of [false,true]){
  const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],external=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  page.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url())});
  await page.context().setOffline(true);
  await page.addInitScript(()=>{localStorage.setItem('sunset-profile-a','protected');});
  const folder=dynamic?'artifacts/dynamic/':'artifacts/handling/',file=lab?'Handling-Lab.html':'Sunset-Rush-Handling.html';
  await page.goto(pathToFileURL(resolve(folder+file)).href);
  await page.waitForSelector('#gtMode');
  const loc=id=>page.locator('#'+id);
  assert.equal(await loc('gtMode').inputValue(),dynamic?'dynamic':'sport');
  await page.screenshot({path:folder+(lab?'lab-menu':'menu')+'.png'});
  for(const value of ['arcade','simulation','legacy','sport']){
    await loc('gtMode').selectOption(value);
    assert.equal(await loc('gtTune').isDisabled(),!lab&&value==='legacy');
  }
  await loc('gtTune').click();
  const knobs=page.locator('#gtSetup input');
  assert.equal(await knobs.count(),lab?15:4);
  await knobs.first().press('ArrowRight');assert.equal(await knobs.first().inputValue(),'1.05');
  await loc('gtDefaults').click();assert.equal(await knobs.first().inputValue(),'1');
  if(lab){
    for(const index of [0,1]){
      await loc('gtWet').selectOption({index});await loc('gtBench').click();
      const rows=page.locator('#gtSetup tr');assert.equal(await rows.count(),14);
      assert.ok((await rows.nth(3).innerText()).includes(index?'55.33':'45.66'));
    }
    await page.screenshot({path:folder+'bench.png'});
  }
  await page.keyboard.press('Escape');
  if(!lab){
    await loc('mSet').click();await loc('guestCreate').click();await loc('cS').click();
    await loc('mGar').click();await page.locator('#cs button').nth(7).click();
    assert.ok(await loc('buyItem').isDisabled());assert.ok(await loc('tryCar').isEnabled());
    await loc('tryCar').click();await page.keyboard.down('w');
    await page.waitForFunction(()=>Number(document.querySelector('#spd').textContent)>30);
    await page.keyboard.up('w');await page.keyboard.press('Escape');await loc('pzG').click();
    assert.equal(await loc('cn2').textContent(),'50');
    await page.locator('#cs button').nth(0).click();
    await page.locator('#tb button').nth(4).click();
    await page.locator('#up button').nth(0).click();
    assert.ok(await loc('buyItem').isDisabled());assert.ok(await loc('tryCar').isEnabled());
    await loc('tryCar').click();await loc('back').click();
    assert.equal(await loc('cn2').textContent(),'50');
    await loc('gm').click();await loc('gtMode').selectOption('legacy');
  }
  if(dynamic)await loc('gtMode').selectOption('dynamic');
  await loc('mPlay').click();await page.keyboard.down('w');
  await page.waitForFunction(()=>Number(document.querySelector('#spd').textContent)>42);
  await page.keyboard.up('w');
  if(dynamic&&!lab)await page.screenshot({path:folder+'play.png'});
  if(lab){
    await page.waitForSelector('#gtLive');
    const text=await loc('gtLive').textContent();
    assert.ok(text.includes(dynamic?'DYNAMIC':'SPORT'));
    assert.match(text,/(?:DYNAMIC|SPORT).*ms[\s\S]*rpm[\s\S]*Yaw[\s\S]*RR/);assert.doesNotMatch(text,/NaN|undefined/);
    await page.screenshot({path:folder+'lab-drive.png'});
    await page.keyboard.press('F2');await loc('gtLive').waitFor({state:'hidden'});
  }else assert.equal(await loc('gtLive').count(),0);
  await page.keyboard.press('Escape');
  const speed=await loc('spd').textContent();
  for(const name of ['legacy','arcade','sport','simulation',...(dynamic?['dynamic']:[])]){
    await loc('gtPauseMode').selectOption(name);
    assert.equal(await loc('gtMode').inputValue(),name);
    assert.equal(await loc('spd').textContent(),speed);
  }
  await loc('pzR').click();await page.keyboard.down('w');
  await page.waitForFunction(v=>document.querySelector('#spd').textContent!==v,speed);
  await page.keyboard.up('w');await page.keyboard.press('Escape');await loc('pzG').click();
  assert.deepEqual(await page.evaluate(()=>({...localStorage})),{'sunset-profile-a':'protected'});
  assert.equal(await page.evaluate(()=>typeof window.__sunset),'undefined');
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log(file,'passed offline');await page.close();
 }
}finally{await browser.close()}
