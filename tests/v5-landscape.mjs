import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';

const out=process.argv.includes('--materials')?'artifacts/v5/terrain':'artifacts/v5/landscape';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-angle=d3d11','--force_high_performance_gpu']});
try{
  const page=await browser.newPage({viewport:{width:1920,height:1080}}),errors=[],samples=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(process.env.GAME_URL+'/?test');await page.waitForFunction(()=>window.__sunset);
  const gpu=await page.evaluate(()=>{const gl=document.querySelector('#c').getContext('webgl2');return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);});
  assert.match(gpu,/NVIDIA/i);
  await page.evaluate(()=>{__sunset.start();__sunset.quality(7);});
  for(let id=0;id<11;id++){
    const sample=await page.evaluate(id=>{
      const g=__sunset;g.track(id);g.step(190);g.step(80,{g:1});g.present(1,0);g.render();
      const {speed,track,renderer}=g.state();return {track,speed,...renderer};
    },id);
    assert.equal(sample.track,id);assert.ok(sample.speed>1);assert.ok(sample.triangles>1000);
    samples.push(sample);await page.waitForFunction(()=>!__sunset.diagnostics().loading);
    if([1,4,5,6,10].includes(id))await page.screenshot({path:out+'/track-'+id+'.jpg',quality:93});
  }
  assert.deepEqual(errors,[]);
  await writeFile(out+'/coverage.json',JSON.stringify({gpu,samples},null,2));
  console.log('All eleven circuits loaded and drove on hardware WebGL at Next-Gen.');
}finally{await browser.close();}

