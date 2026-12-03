export function distribution(values){
  if(!values.length)return null;
  const sorted=[...values].sort((a,b)=>a-b);
  const mean=a=>a.reduce((sum,item)=>sum+item,0)/a.length;
  const percentile=f=>sorted[Math.ceil(sorted.length*f)-1];
  return {count:sorted.length,meanMs:mean(sorted),p95Ms:percentile(.95),p99Ms:percentile(.99),
    fps:1000/mean(sorted),low:1000/mean(sorted.slice(-Math.ceil(sorted.length*.01)))};
}

// Measure a bounded queue of moving-shadow frames between completion fences.
// Presentation and browser queue-notification latency are measured separately.
export async function sustained(render,renderer,webgpu){
  const gl=webgpu?null:renderer.getContext();
  const timer=gl?.getExtension('EXT_disjoint_timer_query_webgl2');
  const samples=[],intervals=[],pixel=new Uint8Array(4);
  const batchSize=24,warm=5,batches=45;
  for(let batch=0;batch<warm+batches;batch++){
    const queries=[],start=performance.now();
    for(let frame=0;frame<batchSize;frame++){
      const query=timer&&gl.createQuery();
      if(query)gl.beginQuery(timer.TIME_ELAPSED_EXT,query);
      render((batch*batchSize+frame)*.009);
      if(query){gl.endQuery(timer.TIME_ELAPSED_EXT);queries.push(query);}
    }
    if(webgpu)await renderer.backend.device.queue.onSubmittedWorkDone();
    else gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    const perFrame=(performance.now()-start)/batchSize;
    if(batch>=warm)intervals.push(perFrame);
    if(webgpu&&renderer.backend.trackTimestamp){
      // Three's timestamp pool groups several render passes by animation
      // frame. Sample one complete additional frame in an empty pool.
      await renderer.resolveTimestampsAsync('render');
      render((batch*batchSize+batchSize-1)*.009);
      const duration=await renderer.resolveTimestampsAsync('render');
      if(!(duration>0&&Number.isFinite(duration)))throw Error('Missing WebGPU frame timestamp');
      if(batch>=warm)samples.push(duration);
    }else if(timer){
      for(let poll=0;poll<100&&!gl.getQueryParameter(queries.at(-1),gl.QUERY_RESULT_AVAILABLE);poll++){
        await new Promise(resolve=>setTimeout(resolve,2));
      }
      const valid=!gl.getParameter(timer.GPU_DISJOINT_EXT);
      for(const q of queries){
        if(batch>=warm&&valid&&gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)){
          const ms=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;if(ms>0)samples.push(ms);
        }
        gl.deleteQuery(q);
      }
    }
  }
  return {frames:batchSize*batches,batchSize,batches,throughput:distribution(intervals),gpu:distribution(samples)};
}
