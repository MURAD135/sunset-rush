import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';

const root=fileURLToPath(new URL('../../',import.meta.url));
const build=path.join(process.env.THREE_LAB_ROOT||path.join(root,'artifacts/engine-lab/node_modules/three'),'build');
const out=path.join(root,'artifacts/engine-lab');
await mkdir(out,{recursive:true});
const uncapped=process.argv.includes('--uncapped'),label=uncapped?'uncapped':'display';
const runBoard=promisify(execFile);
const grid=process.argv.includes('--grid');
const browserName=(grid?'grid-':'')+(process.env.LAB_BROWSER_NAME||'chrome');
const args=['--force_high_performance_gpu'];
if(process.platform==='win32')args.push('--use-angle=d3d11');
if(uncapped)args.push('--disable-frame-rate-limit','--disable-gpu-vsync');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args});
const allowed=new Map([
  ...['three.module.js','three.webgpu.js','three.tsl.js','three.core.js'].map(file=>['/'+file,path.join(build,file)]),
  ['/scene.js',path.join(root,'scripts/renderer-lab/scene.js')],
  ['/grid.js',path.join(root,'scripts/renderer-lab/grid.js')],
  ['/grid.json',path.join(out,'grid.json')],
  ['/timing.js',path.join(root,'scripts/renderer-lab/timing.js')],
  ['/src/assets/fastback.json',path.join(root,'src/assets/fastback.json')]
]);
try{
  const samples=[];
  const sizes=process.argv.includes('--matrix')?[[1920,1080],[2560,1600],[3840,2160]]:[[2560,1600]];
  for(const [width,height] of sizes)for(const mode of ['webgl','webgpu']){
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.origin!=='http://localhost')return route.abort();
      if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><style>body{margin:0;overflow:hidden}</style><script type="module" src="/scene.js"></script>'});
      const file=allowed.get(url.pathname);
      return file?route.fulfill({path:file}):route.fulfill({status:404,body:''});
    });
    const board=[];
    let reading=false;
    const sampler=setInterval(async()=>{
      if(reading||!process.env.SAMPLE_BOARD)return;
      reading=true;
      try{
        const {stdout}=await runBoard('nvidia-smi',['--query-gpu=utilization.gpu,memory.used,power.draw,temperature.gpu','--format=csv,noheader,nounits'],{windowsHide:true});
        board.push(stdout.trim());
      }catch{}finally{reading=false;}
    },500);
    const failed=page.waitForEvent('pageerror',{timeout:0}).then(e=>{throw e});
    try{
    await page.goto('http://localhost/?mode='+mode+'&pacing='+label+(grid?'&grid=1':''));
    const result=await Promise.race([page.waitForFunction(()=>window.result,null,{timeout:grid?240000:90000}).then(handle=>handle.jsonValue()),failed]);
    const timing=result.presentation??result.throughput;
    console.log(mode,width,height,timing.fps.toFixed(1),'GPU ms',result.gpu?.meanMs);
    samples.push({...result,board,browser:browser.version()});await page.screenshot({path:path.join(out,browserName+'-'+mode+'-'+label+'-'+width+(grid?'.png':'.jpg'))});
    await writeFile(path.join(out,browserName+'-'+label+'-v2.json'),JSON.stringify(samples,null,2));
    }finally{clearInterval(sampler);}
    await page.close();
  }
}finally{await browser.close()}
