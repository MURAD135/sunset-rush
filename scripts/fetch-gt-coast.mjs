// Optional authoring inputs. The playable package contains all runtime assets.
import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const dest='artifacts/v5/gt-coast/import';
await mkdir(dest+'/textures',{recursive:true});
async function fetchFile(name,url,digest,algorithm='md5'){
 const response=await fetch(url);
 if(!response.ok)throw Error(name+' HTTP '+response.status);
 const bytes=Buffer.from(await response.arrayBuffer());
 if(createHash(algorithm).update(bytes).digest('hex')!==digest)throw Error(name+' checksum');
 await writeFile(dest+'/'+name,bytes);
}
async function inventory(id){
 const res=await fetch('https://api.polyhaven.com/files/'+id);
 if(!res.ok)throw Error(id+' HTTP '+res.status);
 return res.json();
}
const coast=(await inventory('coast_rocks_05')).gltf['2k'].gltf;
await fetchFile('coast.gltf',coast.url,coast.md5);
for(const [name,file] of Object.entries(coast.include)){
 if(!/^(textures\/)?[\w.-]+$/.test(name))throw Error('Unexpected asset name');
 await fetchFile(name,file.url,file.md5);
}
const road=await inventory('asphalt_04');
for(const channel of ['Diffuse','nor_gl','arm']){
 const file=road[channel]['2k'].jpg;
 await fetchFile('asphalt-'+channel+'.jpg',file.url,file.md5);
}
await fetchFile('concept.glb','https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/CarConcept/glTF-Binary/CarConcept.glb','c272098089d78c5cd9fd9f24ff50ee8acf8d932c55f2d55fc10adb6c8998966b','sha256');
