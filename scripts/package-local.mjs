// Build a portable, offline desktop review copy from the tested production build.
import {build} from 'esbuild';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import path from 'node:path';

const dynamic=process.argv.includes('--dynamic');
const handling=dynamic||process.argv.includes('--handling');
const output=dynamic?'artifacts/dynamic':handling?'artifacts/handling':'artifacts/review';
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
  const mode=dynamic?'dynamic':'handling';
  html=html.replace('<head>', `<head><script>if(location.hash!=="#${mode}-lab")location.hash="${mode}"</script>`);
  if(!html.includes(`location.hash="${mode}"`))throw Error('Missing preview entry point');
  await writeFile(output+'/Sunset-Rush-Handling.html',html);
  await writeFile(output+'/Handling-Lab.html','<!doctype html><meta charset="utf-8"><title>GT Handling Lab</title><script>location.replace("./Sunset-Rush-Handling.html#'+mode+'-lab")</script>');
  for(const [name,target] of [['Play GT','Sunset-Rush-Handling'],['Handling Lab','Handling-Lab']]){
    const chrome='%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe';
    const preferChrome=dynamic?'if exist "'+chrome+'" (start "" "'+chrome+'" "%~dp0'+target+'.html" & exit /b)\r\n':'';
    await writeFile(output+'/'+name+'.cmd','@echo off\r\n'+preferChrome+'start "" "%~dp0'+target+'.html"\r\n');
  }
}else{
  await mkdir('review', {recursive:true});
  await writeFile(output+'/Sunset-Rush.html', html);
}
