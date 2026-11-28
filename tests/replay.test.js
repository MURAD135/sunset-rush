import assert from 'node:assert/strict';
import test from 'node:test';
import {RaceReplay} from '../src/replay.js';
test('replay wraps its buffer, interpolates the heading seam, and leaves input poses untouched',()=>{
 const tape=new RaceReplay(1,1);const pose={x:0,heading:0};for(let i=0;i<125;i++){pose.x=i;pose.heading=i<120?3.13:-3.13;tape.capture([pose]);}
 const before={...pose};assert.equal(tape.duration,1);assert.equal(tape.sample(0)[0].x,60);
 const frame=tape.sample(11.5/12)[0];assert.equal(frame.x,117.5);assert.ok(Math.abs(frame.heading)>3);
 assert.deepEqual(pose,before);tape.reset();assert.equal(tape.sample(0),null);
});
