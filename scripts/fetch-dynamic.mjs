import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const root='artifacts/dynamic/';
const get=async url=>{const r=await fetch(url,{headers:{'User-Agent':'SunsetRush/1.0'}});if(!r.ok)throw Error(url+' '+r.status);return r};
async function save(name,file){
 const digest=b=>createHash('md5').update(b).digest('hex');
 const path=root+name;
 if(digest(await readFile(path).catch(()=>Buffer.alloc(0)))===file.md5)return;
 const bytes=Buffer.from(await (await get(file.url)).arrayBuffer());
 if(digest(bytes)!==file.md5)throw Error(name);
 await writeFile(path,bytes);
}
await mkdir(root+'textures',{recursive:true});
for(const id of ['island_tree_01','wild_rooibos_bush','shrub_01','kloofendal_48d_partly_cloudy_puresky','plastered_wall_02','coast_sand_rocks_02']){
 const files=await (await get('https://api.polyhaven.com/files/'+id)).json();
 if(files.hdri)await save('clouds.hdr',files.hdri['4k'].hdr);
 else if(id.endsWith('_02'))await save(id.startsWith('coast')?'strand.jpg':'stucco.jpg',files.Diffuse['1k'].jpg);
 else {
 const data=files.gltf['1k'].gltf;
 console.log(id,Object.keys(data.include));
 await save((id==='shrub_01'?'shrub':id)+'.gltf',data);
 await Promise.all(Object.entries(data.include).map(([name,f])=>{if(!/^(textures\/)?[\w.-]+$/.test(name))throw Error(name);return save(name,f);}));
 }
}
