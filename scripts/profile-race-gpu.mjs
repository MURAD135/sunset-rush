import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {freemem} from 'node:os';
import {promisify} from 'node:util';
import {distribution} from './renderer-lab/timing.js';

const run=promisify(execFile),out=(process.argv.includes('--mountain')||process.argv.includes('--summit'))?'artifacts/v5/performance/start-fix':process.argv.includes('--terrain')?'artifacts/v5/performance/terrain':process.argv.includes('--landscape')?'artifacts/v5/performance/landscape':process.argv.includes('--night-budget')?'artifacts/v5/performance/night-budget':process.argv.includes('--quayside')?'artifacts/v5/performance/quayside':process.argv.includes('--fleet')?'artifacts/v5/performance/fleet':'artifacts/v5/performance';
await mkdir(out,{recursive:true});
const uncapped=process.argv.includes('--uncapped'),label=uncapped?'uncapped':'display';
const args=['--use-angle=d3d11','--force_high_performance_gpu'];
if(uncapped)args.push('--disable-frame-rate-limit','--disable-gpu-vsync');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args});
const page=await browser.newPage({viewport:{width:2560,height:1600},deviceScaleFactor:1});
const errors=[],report=[];
page.on('pageerror',e=>errors.push(e.message));
try{
  await page.route('**/src/game.js*',async route=>{
    const response=await route.fetch();let source=await response.text();
    const insert=(anchor,addition)=>{
      if(!source.includes(anchor))throw Error('Missing measurement point '+anchor);
      source=source.replace(anchor,addition);
    };
    insert('function race(dt){',`function race(dt){
      if(window.guide && state==='go'){
        const q=cl(P.cum+.13),steer=clamp(wrapAngle(Math.atan2(q[0]-P.x,q[1]-P.z)-P.th)*2.8,-1,1);
        K.g=P.v<32?1:.25;K.b=P.v>35?.55:0;K.l=Math.max(0,steer);K.r=Math.max(0,-steer);
      }`);
    insert('prepareRender(elapsed);','window.startGpuInterval?.();prepareRender(elapsed);');
    insert('rd.render(sc,cam);frameMetrics.add','rd.render(sc,cam);window.endGpuInterval?.(elapsed*1000);frameMetrics.add');
    await route.fulfill({response,body:source});
  });
  await page.goto(process.env.GAME_URL+'/?test');await page.waitForFunction(()=>window.__sunset);
  await page.locator('#mSet').click();await page.locator('#driveMode button').nth(2).click();await page.locator('#cS').click();
  await page.locator('#mGar').click();await page.locator('#tb button').nth(3).click();await page.locator('#wx button').nth(2).click();
  if(process.argv.includes('--fleet'))await page.locator('#tz button').nth(1).click();
  await page.locator('#start').click();
  const adapter=await page.evaluate(()=>{
    const gl=document.querySelector('#c').getContext('webgl2');
    const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if(!ext)throw Error('Hardware timer unavailable');
    let pending=[],active=null;
    window.guide=true;
    window.startGpuInterval=()=>{
      const s=window.currentSample;if(!s)return;
      if(gl.getParameter(ext.GPU_DISJOINT_EXT)){
        s.disjoints++;for(const q of pending)gl.deleteQuery(q);pending=[];s.gpu.length=0;
      }
      while(pending.length&&gl.getQueryParameter(pending[0],gl.QUERY_RESULT_AVAILABLE)){
        const q=pending.shift(),ms=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;
        if(ms>0)s.gpu.push(ms);gl.deleteQuery(q);
      }
      if(pending.length>=64)return;
      active=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,active);
    };
    window.endGpuInterval=dt=>{
      if(!window.currentSample)return;
      window.currentSample.frames.push(dt);
      if(active){gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push(active);active=null;}
    };
    window.finishSample=()=>{const result=window.currentSample;window.currentSample=null;for(const q of pending)gl.deleteQuery(q);pending=[];return result;};
    return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
  });
  if(!/nvidia/i.test(adapter)||/swiftshader|warp/i.test(adapter))throw Error('Physical NVIDIA adapter required');
  const budget=process.argv.includes('--night-budget');
  const scenes=process.argv.includes('--summit')?[[2560,1600,8]]:process.argv.includes('--mountain')?[[2560,1600,6]]:process.argv.includes('--terrain')?[[2560,1600,6],[2560,1600,10]]:budget?[[1920,1080],[2560,1600]]:[[1920,1080],[2560,1600],[3840,2160]];
  for(const [width,height,track] of scenes)for(const quality of (budget?[7]:[4,7])){
    await page.setViewportSize({width,height});
    if(track!==undefined)await page.evaluate(id=>__sunset.track(id),track);
    await page.evaluate(q=>{__sunset.quality(q);__sunset.restart();__sunset.step(185);__sunset.manual(false);},quality);
    await page.waitForFunction(()=>!__sunset.diagnostics().loading);
    await page.waitForTimeout(2200);
    await page.evaluate(()=>window.currentSample={frames:[],gpu:[],disjoints:0});
    const board=[];
    for(let i=0;i<8;i++){
      await page.waitForTimeout(520);
      const reading=await run('nvidia-smi',['--query-gpu=utilization.gpu,memory.used,power.draw,temperature.gpu','--format=csv,noheader,nounits'],{windowsHide:true});
      board.push(reading.stdout.trim());
    }
    const {sample,diagnostics,speed}=await page.evaluate(()=>({sample:window.finishSample(),diagnostics:__sunset.diagnostics(),speed:__sunset.state().speed}));
    if(sample.gpu.length<60||speed<1||diagnostics.canvas.join('x')!==[width,height].join('x'))throw Error('Invalid driving, resolution or GPU sample');
    let browserPrivateMiB=null;
    if(process.argv.includes('--summit')&&process.platform==='win32'){
      const cdp=await browser.newBrowserCDPSession();
      const {processInfo}=await cdp.send('SystemInfo.getProcessInfo');await cdp.detach();
      const ids=processInfo.map(p=>p.id).filter(id=>Number.isSafeInteger(id)&&id>0);
      const {stdout}=await run('powershell.exe',['-NoProfile','-Command',
        '(Get-Process -Id '+ids.join(',')+' -ErrorAction SilentlyContinue | Measure-Object -Sum PrivateMemorySize64).Sum'],{windowsHide:true});
      browserPrivateMiB=Number(stdout.trim())/1048576;
    }
    report.push({track,browserPrivateMiB,availableSystemMiB:freemem()/1048576,heapMiB:diagnostics.heapUsedBytes/1048576,quality:diagnostics.quality,width,height,speed,adapter,frame:distribution(sample.frames),gpu:distribution(sample.gpu),over60Budget:sample.frames.filter(ms=>ms>1000/60).length,worstMs:Math.max(...sample.frames),disjoints:sample.disjoints,board});
    console.log(diagnostics.quality,width,height,report.at(-1).frame.fps.toFixed(1),'GPU ms',report.at(-1).gpu.meanMs.toFixed(2));
    await writeFile(out+(process.argv.includes('--summit')?'/summit-':'/race-')+label+'.json',JSON.stringify(report,null,2));
  }
  if(errors.length)throw Error(errors.join('\n'));
}finally{await browser.close()}
