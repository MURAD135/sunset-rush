import {chromium} from 'playwright';import assert from 'node:assert/strict';import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {SAVE_KEYS,decodeSave} from '../src/save-system.js';
import {tracePage} from './ci-diagnostics.mjs';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
await mkdir('artifacts/phase3',{recursive:true});
const errors=[],checks=[],base=process.env.GAME_URL||'http://127.0.0.1:5173';
try{
 const context=await browser.newContext({viewport:{width:800,height:600},locale:'en-US'}),page=await context.newPage();page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
 await page.addInitScript(()=>{if(!localStorage.getItem('seeded')){localStorage.setItem('seeded','1');localStorage.setItem('sunset-up',JSON.stringify({u:[0,0,0,0,0],c:500}));localStorage.setItem('sunset-st',JSON.stringify({r:7,cu:[6],xp:200}));localStorage.setItem('sunset-day',new Date().toDateString());}});
 await tracePage(page,'writer');
 const ready=()=>page.waitForFunction(()=>window.__sunset&&__sunset.save().status==='saved');const state=()=>page.evaluate(()=>__sunset.save());
 await page.goto(base+'/?test=1');await ready();assert.equal((await state()).coins,500);assert.equal((await state()).stats.r,7);assert.deepEqual((await state()).stats.cu,[6]);checks.push('legacy migration retains wallet, races and unlocked car');
 await page.locator('#mGar').click();await page.locator('#tb button').nth(4).click();await page.locator('#up button').first().click();await page.locator('#buyItem').click();
 await page.waitForFunction(()=>__sunset.save().status==='saved'&&__sunset.save().coins===350);await page.reload();await ready();assert.equal((await state()).coins,350);assert.equal((await state()).upgrades[0],1);checks.push('purchase autosaves atomically and survives reload');
 await page.locator('#mSet').click();assert.equal(await page.evaluate(()=>localStorage.getItem('sunset-local-guest')),null);await page.locator('#guestCreate').click();const guest=await page.evaluate(()=>JSON.parse(localStorage.getItem('sunset-local-guest')));assert.match(guest.id,/^guest-[a-f0-9]{32}$/);assert.equal(await page.locator('#guestCreate').isDisabled(),true);await page.locator('#driveMode button').nth(1).click();await page.locator('#tgS').click();
 const download=page.waitForEvent('download');await page.locator('#saveExport').click();const file=await download,text=await readFile(await file.path(),'utf8');assert.equal(JSON.parse(JSON.parse(text).data['sunset-preferences']).sport,true);assert.equal(JSON.parse(text).data['sunset-local-guest'],undefined);checks.push('real backup download includes preferences and excludes the optional local guest identity');
 const promptReset=async respond=>{
   const pending=page.waitForEvent('dialog');
   const click=page.locator('#rst').click();
   const dialog=await pending;
   assert.equal(dialog.type(),'confirm');
   await respond(dialog);
   await click;
 };
 await promptReset(dialog=>dialog.dismiss());
 assert.equal((await state()).coins,350);
 assert.equal((await state()).upgrades[0],1);
 await promptReset(async dialog=>{
   // The confirmation must still work after the old three-second deadline.
   await new Promise(resolve=>setTimeout(resolve,3200));
   await dialog.accept();
 });
 assert.equal((await state()).coins,0);
 assert.equal((await state()).upgrades[0],0);
 checks.push('reset cancels safely and accepts explicit confirmation after three seconds');
 page.on('dialog',d=>d.accept());const imported=page.waitForEvent('load');await page.locator('#saveFile').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(text)});await imported;await ready();assert.equal((await state()).coins,350);assert.equal((await state()).upgrades[0],1);assert.equal((await state()).stats.r,7);checks.push('confirmed import survives pagehide and reload without stale overwrite');
 await page.locator('#mSet').click();assert.ok(await page.locator('#driveMode button').nth(1).evaluate(e=>e.classList.contains('on')));assert.equal(await page.locator('#tgS').getAttribute('aria-checked'),'false');assert.equal(await page.locator('#guestCreate').isDisabled(),true);assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('sunset-local-guest'))),guest);checks.push('mode and mute restore');checks.push('optional local guest survives reload/import without a cloud account or credential');
 await page.locator('#saveFile').setInputFiles({name:'broken.json',mimeType:'application/json',buffer:Buffer.from('{bad')});await page.waitForFunction(()=>document.getElementById('saveStatus').textContent.includes('Could not'));assert.equal((await state()).coins,350);await page.evaluate(()=>__sunset.flush());assert.match(await page.locator('#saveStatus').textContent(),/Could not/);checks.push('corrupt import leaves profile intact and its error remains visible after autosave');
 await page.evaluate(()=>{const original=Storage.prototype.setItem;window.restoreStorage=()=>Storage.prototype.setItem=original;Storage.prototype.setItem=function(k,v){if(k.startsWith('sunset-profile-'))throw new DOMException('Quota','QuotaExceededError');return original.call(this,k,v);};});
 await page.locator('#driveMode button').first().click();await page.waitForFunction(()=>__sunset.save().status==='unavailable');assert.ok(await page.locator('#saveNotice').isVisible());await page.evaluate(async()=>{restoreStorage();await __sunset.flush();});assert.equal((await state()).status,'saved');checks.push('quota failure visible and retry succeeds');
 await page.evaluate(()=>{const request=navigator.locks.request.bind(navigator.locks);window.restoreLocks=()=>navigator.locks.request=request;navigator.locks.request=()=>Promise.reject(new DOMException('Lock unavailable','SecurityError'));});
 await page.locator('#driveMode button').nth(1).click();await page.waitForFunction(()=>__sunset.save().status==='unavailable');assert.ok(await page.locator('#saveNotice').isVisible());
 assert.equal((await state()).coins,350);await page.evaluate(async()=>{restoreLocks();await __sunset.flush();});assert.equal((await state()).status,'saved');checks.push('denied Web Lock reports unsaved state without unhandled rejection and retries safely');
 const other=await context.newPage();
 await tracePage(other,'stale');
 other.on('pageerror',e=>{errors.push(e.message);console.error(e.stack);});
 // Hold the real profile lock until both tabs have read the same generation.
 // Queue the original tab's distinct preference change first, ahead of any autosave.
 const initial=await page.evaluate(()=>new Promise((resolve,reject)=>{
   navigator.locks.request('sunset-rush-profile',()=>new Promise(release=>{
     window.releaseWriter=release;
     __sunset.driving(false);
     window.writerCommit=__sunset.flush();
     resolve(__sunset.save().revision);
   })).catch(reject);
 }));
 await other.addInitScript(()=>{
   document.addEventListener('DOMContentLoaded',()=>{
     const s=window.__sunset?.save();
     window.openedProfile={revision:s?.revision,status:s?.status,coins:s?.coins};
   },{once:true});
 });
 // Headless Chromium keeps both tabs visible. Exercise the game's page
 // lifecycle during shader startup only. The queued write and the pagehide
 // flush both use real Web Locks. Resume both pages before either can commit.
 const parked=await page.evaluate(()=>{
   dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));
   return __sunset.power();
 });
 let resumed;
 try{
   await other.goto(base+'/?test=1',{waitUntil:'domcontentloaded'});
   await other.waitForLoadState('load');
 }finally{
   resumed=await page.evaluate(()=>{
     dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
     window.releaseWriter();
     return __sunset.power();
   });
 }
 assert.equal(parked.pageHidden,true);
 assert.equal(resumed.pageHidden,false);
 assert.equal(resumed.rendered,parked.rendered);
 assert.equal(await page.evaluate(()=>window.writerCommit),true);
 await other.waitForFunction(()=>window.__sunset&&__sunset.save().status==='conflict',undefined,{polling:100});
 const stale=await other.evaluate(async()=>{
   const rejected=await __sunset.flush();
   return {opened:window.openedProfile,flushed:rejected,status:__sunset.save().status,revision:__sunset.save().revision};
 });
 assert.deepEqual(stale.opened,{revision:initial,status:'saved',coins:350});
 assert.equal(stale.status,'conflict');
 assert.equal(stale.revision,initial);
 assert.equal(stale.flushed,false);
 const writer=await page.evaluate(keys=>navigator.locks.request('sunset-rush-profile',()=>{
   const {revision,status}=__sunset.save();
   return {revision,status,slots:keys.map(k=>localStorage.getItem(k))};
 }),SAVE_KEYS);
 const durable=writer.slots.filter(Boolean).map(raw=>decodeSave(raw)).sort((a,b)=>b.revision-a.revision)[0];
 assert.equal(writer.status,'saved');
 assert.ok(writer.revision>initial);
 assert.equal(durable.revision,writer.revision);
 assert.equal(JSON.parse(durable.data['sunset-preferences']).sport,false);
 assert.equal(JSON.parse(durable.data['sunset-up']).c,350);
 console.log('Profile revisions', {writer:writer.revision,stale:stale.revision,durable:durable.revision});
 checks.push('second tab makes the stale writer read-only');
 await other.close();
 await page.reload();await ready();assert.equal((await state()).stats.r,7);assert.equal((await state()).coins,350);checks.push('daily award does not repeat on reload');
 await page.locator('#mSet').click();await page.locator('#saveStatus').scrollIntoViewIfNeeded();await page.screenshot({path:'artifacts/phase3/save-settings.png'});
 assert.deepEqual(errors,[]);await mkdir('artifacts/phase3',{recursive:true});await writeFile('artifacts/phase3/save-browser.json',JSON.stringify({checks,errors},null,2));console.log(JSON.stringify({checks,errors},null,2));
}finally{await browser.close();}
