// Build a portable, offline desktop review copy from the tested production build.
import {build} from 'esbuild';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import path from 'node:path';

const handling=process.argv.includes('--handling');
const output=handling?'artifacts/handling':'artifacts/review';
const dist = path.resolve(handling?output+'/dist':'dist');
let html = await readFile(path.join(dist, 'index.html'), 'utf8');
const entry = html.match(/<script type="module" crossorigin src="([^"]+)"><\/script>/)[1];
const css = html.match(/<link rel="stylesheet" crossorigin href="([^"]+)">/)[1];
const result = await build({entryPoints:[path.join(dist, entry)], bundle:true, format:'iife', minify:true, write:false});
const code = result.outputFiles[0].text;
const cssText = await readFile(path.join(dist, css), "utf8");
await mkdir(output, {recursive:true});
html = html.replace(/<script type="module"[^>]+><\/script>/, '')
  .replace(/<link rel="(?:modulepreload|manifest|apple-touch-icon|icon)"[^>]*>/g, '')
  .replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + cssText + '</style>')
  .replace('</body>', () => '<script>' + code.replace(/<\/script/gi, '<\\/script') + '</script></body>');
if(handling){
  // Set the isolated mode before game initialization, even with a stray file URL fragment.
  html=html.replace('<head>', '<head><script>if(location.hash!=="#handling-lab")location.hash="handling"</script>');
  if(!html.includes('location.hash="handling"'))throw Error('Missing preview entry point');
  await writeFile(output+'/Sunset-Rush-Handling.html',html);
  await writeFile(output+'/Handling-Lab.html','<!doctype html><meta charset="utf-8"><title>GT Handling Lab</title><script>location.replace("./Sunset-Rush-Handling.html#handling-lab")</script>');
  for(const [name,target] of [['Play GT','Sunset-Rush-Handling'],['Handling Lab','Handling-Lab']]){
    await writeFile(output+'/'+name+'.cmd','@echo off\r\nstart "" "%~dp0'+target+'.html"\r\n');
  }
}else{
  await mkdir('review', {recursive:true});
  await writeFile(output+'/Sunset-Rush.html', html);
}
