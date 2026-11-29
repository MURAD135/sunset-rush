import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:process.platform==='win32'?['--use-angle=d3d11']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1280,height:800}}),external=[],errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url())});
 await page.context().setOffline(true);await page.goto(pathToFileURL(resolve('artifacts/review/Sunset-Rush-4.1.html')).href);
 await page.locator('#mGar').click();await page.locator('#cs button').nth(7).click();
 assert.ok(await page.locator('#buyItem').isDisabled());await page.locator('#tryCar').click();
 await page.keyboard.down('w');await page.waitForFunction(()=>Number(document.querySelector('#spd').textContent)>30);
 await page.keyboard.up('w');await page.keyboard.press('Escape');await page.locator('#pzG').click();
 assert.equal(await page.locator('#cn2').textContent(),'50');
 assert.equal(await page.evaluate(()=>typeof window.__sunset),'undefined');assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 console.log('Portable production HTML passed offline launch, unpaid loaner controls, wallet and exit.');
}finally{await browser.close()}
