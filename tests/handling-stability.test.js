import test from 'node:test';
import assert from 'node:assert/strict';
import {cars} from '../src/catalogue.js';
import {advanceDynamics,createDynamics} from '../src/powertrain.js';
import {contactFrame} from '../src/road-surface.js';
import {handlingProfile,handlingStore} from '../src/handling.js';
import {laneChange} from '../src/handling-bench.js';
import {steeringResponse} from '../src/driving.js';
import {ChaseCamera} from '../src/presentation.js';

for(const mode of ['arcade','sport','simulation','dynamic'])for(const wet of [false,true]){
 test(mode+' settles after a gentle steering pulse from 180 km/h '+(wet?'wet':'dry'),()=>{
  const s=createDynamics(),tuning=handlingProfile(mode),spec=cars[0],dt=1/60;
  let v=50,steer=0,peak=0,tail=0;
  s.gear=5;for(const wheel of s.wheels)wheel.omega=v/.335;
  for(let i=0;i<300;i++){
    const target=i<30?.085:0;
    steer=steeringResponse(steer,target,v,0,dt,true,tuning,'keyboard');
    contactFrame(s,spec,190,i*v*dt,0,()=>0,dt,tuning.spring,tuning);
    v=advanceDynamics(s,spec,v,{steer,centered:target===0,grip:wet?.8:1,wet,rainfall:wet?.55:0,engine:0,
      gas:.34,brake:0,boost:0,handbrake:0,assisted:true,tuning},dt);
    peak=Math.max(peak,Math.abs(s.yawRate));
    if(i>=240)tail=Math.max(tail,Math.abs(s.yawRate),Math.abs(s.slipAngle));
  }
  assert.ok(peak>.025&&peak<.4&&tail<.003&&v>40,JSON.stringify({v,peak,tail}));
  const lane=laneChange(tuning,wet);
  assert.ok(lane.offset>1&&Math.abs(lane.residual)<.5,JSON.stringify(lane));
 });
}

test('wet Simulation correction starts only on release and preserves initial yaw',()=>{
 function run(enable){
  const s=createDynamics(),spec=cars[0],dt=1/60,tuning=handlingProfile('simulation');
  s.gear=5;for(const wheel of s.wheels)wheel.omega=50/.335;
  let v=50,steer=0,tail=0,post=0;const entry=[];
  for(let i=0;i<300;i++){
   const held=i<30;
   steer=steeringResponse(steer,held?.085:0,v,0,dt,true,tuning,'keyboard');
   contactFrame(s,spec,190,i*v*dt,0,()=>0,dt,tuning.spring,tuning);
   v=advanceDynamics(s,spec,v,{steer,centered:enable&&!held,grip:.8,wet:true,rainfall:.55,
      engine:0,gas:.34,brake:0,boost:0,handbrake:0,assisted:true,tuning},dt);
   if(held)entry.push([s.yawRate,s.slipAngle,steer,v]);
   if(i===60)post=Math.abs(s.slipAngle);
   if(i>=240)tail=Math.max(tail,Math.abs(s.yawRate),Math.abs(s.slipAngle));
  }
  return {entry,tail,post};
 }
 const prior=run(false),current=run(true);
 assert.deepEqual(current.entry,prior.entry);
 assert.ok(current.tail<.003&&current.tail<prior.tail&&current.post>.01);
 console.log('Wet 180 km/h, peak residual and entry yaw at 0.5 s',prior.tail,current.tail,current.entry.at(-1)[0]);
});

test('camera follow, shake and orbit distance are independent of the vehicle pose',()=>{
 const pose={x:0,y:0,z:0,heading:0,direction:0,speed:20,boost:0,shake:.2};
 function sample(changes){
   const camera=new ChaseCamera(),tuning={...handlingProfile(),...changes};
   camera.update(pose,0,0,1,tuning);
   const view=camera.update({...pose,heading:.2,direction:.2},0,1/60,1,tuning);
   return {...view,heading:camera.heading,distance:camera.distance};
 }
 const base=sample({}),fixed=sample({shake:0}),lead=sample({cameraGain:0});
 assert.equal(fixed.shakeY,0);assert.notEqual(base.shakeY,0);
 assert.ok(sample({cameraLag:.12}).heading<base.heading);
 assert.equal(lead.heading,base.heading);assert.notEqual(lead.lookX,base.lookX);
 assert.ok(sample({distance:1.1}).distance>base.distance);
 assert.equal(pose.heading,0);
});

test('preview cannot read or write the normal profile slots',()=>{
 const map=new Map([['sunset-profile-a','original']]);
 const store=handlingStore({getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)});
 assert.equal(store.getItem('sunset-profile-a'),null);
 store.setItem('sunset-profile-a','preview');assert.equal(map.get('sunset-profile-a'),'original');
 assert.equal(store.getItem('sunset-profile-a'),'preview');
});
