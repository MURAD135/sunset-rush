import test from 'node:test';
import assert from 'node:assert/strict';
import { RaceAudio, engineVoice } from '../src/audio.js';
function context(){
  const param=()=>({value:0,setTargetAtTime(v,t,c){assert.ok(Number.isFinite(v)&&c>0);this.value=v;},setValueAtTime(v){this.value=v;},cancelScheduledValues(){},linearRampToValueAtTime(v){this.value=v;},exponentialRampToValueAtTime(v){assert.ok(v>0);this.value=v;}});
  const node=()=>({delayTime:param(),pan:param(),gain:param(),frequency:param(),threshold:param(),ratio:param(),setPeriodicWave(wave){this.wave=wave;},connect(){},disconnect(){this.disconnected=true;},start(){this.started=true;},stop(){this.stopped=true;}});
  return {sampleRate:8000,currentTime:0,state:'running',destination:{},createPeriodicWave:(real,imag)=>({real,imag}),createDelay:node,createStereoPanner:node,createGain:node,createDynamicsCompressor:node,createOscillator:node,createBiquadFilter:node,createBufferSource:node,createBuffer:(n,l)=>({getChannelData:()=>new Float32Array(l)}),resume:async()=>{}};
}
test('engine voices respond to load, speed, shifts and electric selection',()=>{
  assert.ok(engineVoice(10,1).frequency>engineVoice(2,1).frequency);
  assert.ok(engineVoice(10,1).gain>engineVoice(10,0).gain);
  assert.equal(engineVoice(13,1).gear,1);assert.equal(engineVoice(50,1,7).electric,true);
});
test('pooled audio retains seven sources through races and cues, mutes and disposes',()=>{
  const audio=new RaceAudio(context()),before=audio.diagnostics();
  for(let i=0;i<5000;i++){audio.update({active:true,speed:i%90,throttle:1,car:i%8,nitro:i%2,drift:.5,weather:2});audio.cue(400,.1);}
  assert.deepEqual(audio.diagnostics(),before);assert.equal(before.sources,7);
  audio.update({active:true,muted:true});assert.equal(audio.master.gain.value,0);
  audio.silence();audio.dispose();assert.ok(audio.nodes.every(n=>n.disconnected));assert.ok(audio.sources.every(n=>n.stopped));
});

test('audio resume handles successful, rejected and synchronously denied browser resumes',async()=>{
 const ctx=context(),audio=new RaceAudio(ctx);assert.equal(await audio.resume(),true);
 ctx.resume=()=>Promise.reject(new Error('NotAllowedError'));assert.equal(await audio.resume(),false);
 ctx.resume=()=>{throw new Error('InvalidStateError');};assert.equal(await audio.resume(),false);
 audio.dispose();
});
test('suspend silences audio and handles unsupported or interrupted contexts',async()=>{
 const ctx=context(),audio=new RaceAudio(ctx);audio.update({active:true,speed:40});ctx.suspend=async()=>{};assert.equal(await audio.suspend(),true);assert.equal(audio.master.gain.value,0);ctx.suspend=()=>Promise.reject(new Error('closed'));assert.equal(await audio.suspend(),false);audio.dispose();
});

test('Dynamic conveys GT engine load and early scrub without overriding mute or the mixer',()=>{
 const audio=new RaceAudio(context());
 const run=(dynamic,extra={})=>{
   audio.update({active:true,dynamic,load:.82,speed:28,rpm:4500,throttle:.92,drift:.26,...extra});
   return [audio.engine.gain.gain.value,audio.engine.filter.frequency.value,audio.skid.gain.value];
 };
 const base=run(false),live=run(true);
 assert.ok(live.every((value,i)=>value>base[i]));
 assert.deepEqual(run(false),base);
 run(true,{muted:true});assert.equal(audio.master.gain.value,0);
 const quiet=run(true,{mixer:{engine:0,road:0,effects:0}});
 assert.equal(quiet[0],0);assert.equal(quiet[2],0);
 audio.dispose();
});
