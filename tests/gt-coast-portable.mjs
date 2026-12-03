import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-angle=d3d11','--force_high_performance_gpu']});
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],remote=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))remote.push(r.url())});
 await page.context().setOffline(true);
 const file=pathToFileURL(resolve('artifacts/review/Sunset-Rush-5.0-preview.html')).href;
 await page.goto(file+'#gt-coast');
 await page.waitForSelector('#mPlay');const before=await page.evaluate(()=>JSON.stringify(localStorage));
 await page.locator('#mPlay').click();await page.keyboard.down('w');
 await page.waitForFunction(()=>Number(document.querySelector('#spd').textContent)>40);
 await page.keyboard.up('w');await page.keyboard.press('Escape');await page.locator('#pzG').click();
 assert.equal(await page.evaluate(()=>JSON.stringify(localStorage)),before);
 assert.ok(await page.evaluate(()=>sessionStorage.length>0));
 assert.deepEqual(remote,[]);assert.deepEqual(errors,[]);
 console.log('GT showcase drove offline and kept the regular save store intact.');
}finally{await browser.close()}
