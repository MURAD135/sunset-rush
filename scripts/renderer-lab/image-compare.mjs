import {readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const {PNG}=createRequire(import.meta.url)('playwright-core/lib/utilsBundle');
const out='artifacts/engine-lab';
const results=[];
for(const width of [1920,2560,3840]){
  const image=async backend=>PNG.sync.read(await readFile(out+'/grid-chrome-'+backend+'-display-'+width+'.png'));
  const [a,b]=await Promise.all([image('webgl'),image('webgpu')]);
  if(a.width!==b.width||a.height!==b.height)throw Error('Mismatched viewports');
  let squareError=0,similarity=0,blocks=0,variance=0;
  for(let y=0;y<a.height;y+=8)for(let x=0;x<a.width;x+=8){
    let n=0,sa=0,sb=0,saa=0,sbb=0,sab=0;
    for(let j=y;j<Math.min(y+8,a.height);j++)for(let i=x;i<Math.min(x+8,a.width);i++){
      const k=4*(j*a.width+i);
      const luma=p=>.2126*p[k]+.7152*p[k+1]+.0722*p[k+2];
      const u=luma(a.data),v=luma(b.data);sa+=u;sb+=v;saa+=u*u;sbb+=v*v;sab+=u*v;n++;
      for(let c=0;c<3;c++)squareError+=(a.data[k+c]-b.data[k+c])**2;
    }
    const ma=sa/n,mb=sb/n,va=saa/n-ma*ma,vb=sbb/n-mb*mb,cov=sab/n-ma*mb;
    similarity+=(2*ma*mb+6.5025)*(2*cov+58.5225)/((ma*ma+mb*mb+6.5025)*(va+vb+58.5225));
    variance+=va;blocks++;
  }
  if(variance/blocks<1)throw Error('Capture lacks spatial detail');
  const mse=squareError/(a.width*a.height*3);
  results.push({width,height:a.height,windowLumaSSIM:similarity/blocks,rgbPSNRdB:mse?10*Math.log10(255**2/mse):null});
}
console.log(results);await writeFile(out+'/grid-image-comparison.json',JSON.stringify(results,null,2));
