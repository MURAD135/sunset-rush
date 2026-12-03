import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:process.platform==='win32'?['--use-angle=d3d11']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1600,height:1000}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto(process.env.GAME_URL+'/?test');await page.waitForFunction(()=>window.__sunset);
 await page.locator('#mGar').click();await page.locator('#cs button').nth(2).click();
 await page.evaluate(()=>{__sunset.quality(6);for(let i=0;i<8;i++){__sunset.tick(.1);__sunset.render();}});
 await mkdir('artifacts/v41/visual',{recursive:true});await page.screenshot({path:'artifacts/v41/visual/rally.jpg'});
 await page.locator('#vw button').filter({hasText:/Photo|تصوير/}).click();
 await page.locator('#photoStudio input').last().evaluate(el=>el.value=8);
 const downloaded=page.waitForEvent('download');await page.locator('#photoSave').click();const file=await downloaded;
 await file.saveAs('artifacts/v41/visual/showroom-photo.png');
 await page.locator('#photoExit').click();await page.locator('#tryCar').click();await page.evaluate(()=>{__sunset.step(180,{g:1});__sunset.render()});
 await page.locator('#psb').click();await page.locator('#racePhoto').click();await page.locator('#photoExit').click();
 assert.ok(await page.locator('#pzR').isVisible());await page.locator('#pzR').click();assert.deepEqual(errors,[]);
 console.log('Cinematic shader, workshop photograph, PNG export and pause restoration passed.');
}finally{await browser.close()}
