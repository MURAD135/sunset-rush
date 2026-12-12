// Stream milestones to the existing per-command logs, including on timeout.
// Never wait on a stalled page in the error path or record profile contents.
export async function tracePage(page,label){
  const start=performance.now(),pending=new Set();
  const log=(event,details)=>console.log('[browser]',label,Math.round(performance.now()-start),event,pending.size,details??'');
  page.on('request',request=>pending.add(request));
  page.on('requestfinished',request=>pending.delete(request));
  page.on('requestfailed',request=>{
    pending.delete(request);
    log('requestfailed',request.resourceType()+' '+request.failure()?.errorText);
  });
  page.on('response',response=>{if(response.status()>=400)log('http',response.status()+' '+response.request().resourceType());});
  for(const event of ['domcontentloaded','load','crash','close'])page.on(event,()=>log(event));
  page.on('pageerror',error=>log('pageerror',error.message));
  page.on('console',message=>{
    if(message.text().startsWith('CI_STATE '))log(message.text());
    else if(message.type()==='error')log('console error',message.text().slice(0,300));
  });
  await page.addInitScript(()=>{
    if(window!==top)return;
    function report(event){
      const g=window.__sunset,save=g?.save(),d=g?.diagnostics();
      console.info('CI_STATE '+JSON.stringify({event,ready:document.readyState,visibility:document.visibilityState,
        app:!!g,save:save?.status,revision:save?.revision,quality:d?.quality,canvas:d?.canvas,
        loading:d?.loading,samples:g?.state().frameTimes.length,resources:performance.getEntriesByType('resource').length}));
    }
    for(const event of ['DOMContentLoaded','visibilitychange','webglcontextlost','webglcontextrestored']){
      document.addEventListener(event,()=>report(event),true);
    }
    document.addEventListener('click',e=>report('click '+(e.target.closest('button')?.id||e.target.tagName)),true);
    setInterval(()=>report('progress'),10000);
  });
}
