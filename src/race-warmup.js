import * as T from 'three';
const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));

export function raceWarmup(renderer,scene,camera,notice){
  const linear=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  let revision=0,pending=false,last=null,readyKey='';
  function cancel(){
    revision++;pending=false;notice.hidden=true;
  }
  async function start(key,textures,prepare,onReady){
    cancel();if(key===readyKey)return;
    const token=revision,started=performance.now();pending=true;notice.hidden=false;
    try{
      // Give the status a paint before submitting the programs for both encodings.
      await nextFrame();await nextFrame();if(token!==revision)return;
      await textures.ready();if(token!==revision)return;
      const programs=new Set(),gl=renderer.getContext(),ext=gl.getExtension('KHR_parallel_shader_compile');
      const restore=renderer.getRenderTarget();
      try{
        renderer.compile(scene,camera,programs);
        renderer.setRenderTarget(linear);renderer.compile(scene,camera,programs);
      }finally{renderer.setRenderTarget(restore);}
      for(const texture of textures.list())if(texture?.image)renderer.initTexture(texture);
      if(ext)while(!gl.isContextLost()&&[...programs].some(p=>!gl.getProgramParameter(p,ext.COMPLETION_STATUS_KHR))){
        await nextFrame();if(token!==revision)return;
      }
      if(gl.isContextLost()||token!==revision)return;
      // Exercise the actual depth, reflection and opaque passes before simulation starts.
      prepare();renderer.render(scene,camera);
      last={ms:performance.now()-started,programs:programs.size,parallel:!!ext};
      readyKey=key;
    }finally{if(token===revision){pending=false;notice.hidden=true;onReady();}}
  }
  return {start,cancel,get pending(){return pending;},get last(){return last;}};
}

