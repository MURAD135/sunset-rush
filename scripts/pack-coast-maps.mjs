// Re-encode the verified photographer's maps without display transforms.
import {chromium} from 'playwright';
import {readFile,writeFile} from 'node:fs/promises';
const src='artifacts/v5/gt-coast/import/';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
try{
 const page=await browser.newPage();
 for(const [type,rock,road] of [['color','diff','Diffuse'],['normal','nor_gl','nor_gl'],['orm','arm','arm']]){
   for(const [surface,path] of [['ledge','textures/coast_rocks_05_'+rock+'_2k.jpg'],['asphalt','asphalt-'+road+'.jpg']]){
     const input=(await readFile(src+path)).toString('base64');
     const result=await page.evaluate(async({input,type})=>{
       const bytes=Uint8Array.from(atob(input),c=>c.charCodeAt(0));
       const img=await createImageBitmap(new Blob([bytes],{type:'image/jpeg'}),{colorSpaceConversion:'none'});
       const canvas=document.createElement('canvas');canvas.width=canvas.height=2048;
       const ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,2048,2048);img.close();
       return canvas.toDataURL('image/webp',type==='normal'?.94:.86).split(',')[1];
     },{input,type});
     await writeFile('src/assets/golden-'+surface+'-'+type+'.webp',Buffer.from(result,'base64'));
   }
 }
}finally{await browser.close()}
