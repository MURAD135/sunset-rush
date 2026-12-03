import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:process.platform==='win32'?['--use-angle=d3d11']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1280,height:800}}),external=[],errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url())});
 await page.context().setOffline(true);await page.goto(pathToFileURL(resolve('artifacts/review/Sunset-Rush-5.0-preview.html')).href);
 const byline=page.locator('.developer-credit');
 assert.equal(await page.locator('meta[name=author]').getAttribute('content'),'Murad Adnan Khayoon');
 assert.equal(await byline.locator('bdi').innerText(),'Murad Adnan Khayoon');
 await page.locator('#mSet').click();await page.locator('#lg button').nth(1).click();await page.locator('#cS').click();
 assert.match(await byline.innerText(),/Developed by\s+Murad Adnan Khayoon/);
 await page.setViewportSize({width:390,height:844});
 const box=await byline.boundingBox();assert.ok(box&&box.y>=0&&box.y+box.height<=844);
 await page.setViewportSize({width:1280,height:800});
 await page.locator('#mGar').click();await page.locator('#cs button').nth(7).click();
 assert.ok(await page.locator('#buyItem').isDisabled());await page.locator('#tryCar').click();
 await page.keyboard.down('w');await page.waitForFunction(()=>Number(document.querySelector('#spd').textContent)>30);
 await page.keyboard.up('w');await page.keyboard.press('Escape');await page.locator('#pzG').click();
 assert.equal(await page.locator('#cn2').textContent(),'50');
 assert.equal(await page.evaluate(()=>typeof window.__sunset),'undefined');assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 console.log('Portable production HTML passed offline launch, unpaid loaner controls, wallet and exit.');
}finally{await browser.close()}
