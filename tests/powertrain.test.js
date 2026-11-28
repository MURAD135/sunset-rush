import test from 'node:test';
import assert from 'node:assert/strict';
import {cars} from '../src/catalogue.js';
import {advanceDynamics,createDynamics} from '../src/powertrain.js';
import {FixedClock} from '../src/physics.js';
const inputs={steer:0,gas:1,brake:0,handbrake:0,boost:0,grip:1,assisted:true,manual:false,engine:0};
function run(hz,grip=1,index=0){
 const clock=new FixedClock(),s=createDynamics();let speed=0,time=0,peak=0;
 for(let i=0;i<hz*12;i++)clock.advance(1/hz,dt=>{
  speed=advanceDynamics(s,cars[index],speed,{...inputs,grip,gas:time<9?1:0,brake:time<9?0:1,steer:time>5&&time<6?.3:0},dt);
  time+=dt;peak=Math.max(peak,speed);
 });
 return {speed,peak,s};
}
test('wheel loads, shifts and braking are deterministic across display cadences',()=>{
 const base=run(60);
 for(const hz of [30,120,144,240])assert.deepEqual(run(hz),base);
 assert.ok(base.peak>24);assert.ok(base.speed<base.peak-12);assert.ok(base.s.wheels.every(w=>w.load>0&&Number.isFinite(w.travel)));
});
test('drive layouts, mass, torque and wet grip change acceleration',()=>{
 const peaks=cars.map((_,i)=>run(60,1,i).peak);
 assert.equal(new Set(peaks).size,8);assert.ok(run(60,.6).peak<peaks[0]);
});

test('a closed throttle transmits engine braking through the driven axle',()=>{
 const spec=cars[0];
 function coast(torque){
   const state=createDynamics();state.gear=3;
   let speed=28;for(const wheel of state.wheels)wheel.omega=speed/.335;
   for(let i=0;i<120;i++)speed=advanceDynamics(state,{...spec,torque},speed,{...inputs,gas:0,manual:true},1/60);
   return speed;
 }
 assert.ok(coast(spec.torque)<coast(0)-.05);
});
