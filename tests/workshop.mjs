import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:process.platform==='win32'?['--use-angle=d3d11']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.GAME_URL+'/?test');await page.waitForFunction(()=>window.__sunset);
 await page.locator('#mGar').click();await page.locator('#cs button').nth(7).click();await page.locator('#tb button').nth(4).click();
 assert.equal(await page.locator('#carSetup button').isDisabled(),true);
 const tune=page.locator('#carSetup input').nth(2);
 await tune.evaluate(el=>{el.value='412';el.dispatchEvent(new Event('input',{bubbles:true}));});assert.match(await page.locator('#carSetup').innerText(),/4.12/);
 const wallet=await page.evaluate(()=>__sunset.save().coins);
 await page.locator('#tryCar').click();await page.locator('#reverseGear').click();
 await page.evaluate(()=>__sunset.step(100,{g:1}));
 assert.match(await page.locator('#gearReadout').innerText(),/^R/);
 const s=await page.evaluate(()=>__sunset.state());assert.ok(s.speed>0&&s.speed<=8);assert.ok(Math.cos(s.direction-s.heading)<0);
 await page.locator('#back').click();assert.equal(await page.evaluate(()=>__sunset.save().coins),wallet);
 await page.locator('#tb button').first().click();await page.locator('#cs button').first().click();await page.locator('#tb button').nth(4).click();
 await tune.evaluate(el=>{el.value='412';el.dispatchEvent(new Event('input',{bubbles:true}));});await page.locator('#carSetup button').click();await page.evaluate(()=>__sunset.flush());await page.reload();
 await page.locator('#mGar').click();await page.locator('#tb button').nth(4).click();assert.equal(await tune.inputValue(),'412');
 assert.deepEqual(errors,[]);console.log('Workshop save, unpaid setup trial, reverse and wallet passed.');
}finally{await browser.close()}
