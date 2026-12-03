import {handlingBench} from '../src/handling-bench.js';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const path='artifacts/handling';
await mkdir(path,{recursive:true});
const label=process.argv[2]||'legacy';
const tuning=label==='legacy'?null:(await import('../src/handling.js')).handlingProfile(label);
const dry=handlingBench(tuning),wet=handlingBench(tuning,true);
for(const sample of [dry,wet]){
 assert.ok(sample.cadence.every(c=>c.tick===240&&c.kmh===sample.cadence[0].kmh));
 assert.ok(sample.brakingM>5&&sample.to100>1&&sample.steerMs>0);
}
console.log(JSON.stringify(dry),JSON.stringify({wetStop:wet.brakingM,wetRecovery:wet.recoveryMs}));
await writeFile(path+'/'+label+'.json',JSON.stringify({dry,wet},null,2),{flag:label==='legacy'?'wx':'w'});
