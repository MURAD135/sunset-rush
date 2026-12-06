import * as T from 'three';

export function createAsphalt(width=2048){
  // One lane-width texture. Longitudinal joints, rubber and aggregate use
  // separate spatial scales so the surface still reads at a shallow angle.
  const w=width,h=width/4,canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d'),img=ctx.createImageData(w,h);
  let seed=4937;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const wear=new Float32Array(w);
  for(let x=0;x<w;x++){
    const u=x/w;
    for(const stripe of [.20,.32,.68,.80])wear[x]+=24*Math.exp(-((u-stripe)**2)/.0017);
  }
  for(let y=0,i=0;y<h;y++){
    const wave=Math.sin(y/h*2*Math.PI);
    for(let x=0;x<w;x++,i+=4){
      const grain=random(),tone=176+grain*53+(grain>.96?22:0)-wear[x]+wave*2;
      img.data[i]=tone;img.data[i+1]=tone+1;img.data[i+2]=tone+3;img.data[i+3]=255;
    }
  }
  ctx.putImageData(img,0,0);ctx.strokeStyle='rgba(56,52,53,.48)';ctx.lineWidth=2;
  for(const start of [.12,.51,.88]){
    ctx.beginPath();for(let y=0;y<=h;y+=8){
      const x=w*start+3*Math.sin(2*Math.PI*y/h)+2*Math.sin(12*Math.PI*y/h);
      if(!y)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    }ctx.stroke();
  }
  const map=new T.CanvasTexture(canvas);map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8;return map;
}
