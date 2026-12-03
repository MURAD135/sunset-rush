import test from 'node:test';
import assert from 'node:assert/strict';
import {handlingProfile} from '../src/handling.js';
import {handlingBench} from '../src/handling-bench.js';
import {ArcadePhysics} from '../src/physics.js';
import {advanceDynamics,createDynamics} from '../src/powertrain.js';
import {contactFrame} from '../src/road-surface.js';
import {cars} from '../src/catalogue.js';

test('Sport transfers power in the first tick and recovers after a real slide on both surfaces',()=>{
 for(const wet of [false,true]){
   const original=handlingBench(null,wet),sport=handlingBench(handlingProfile(),wet);
   assert.equal(sport.throttleMs,original.throttleMs);
   assert.ok(sport.peakSlip>8&&sport.peakSlip<25&&sport.recoveryMs<original.recoveryMs);
   assert.ok(sport.brakingM<original.brakingM&&sport.to100<original.to100);
   if(!wet)assert.ok(sport.halfSecondKmh>original.halfSecondKmh);
 }
});
test('GT modes have distinct transient response and isolated settings',()=>{
 const a=handlingProfile('arcade'),s=handlingProfile(),m=handlingProfile('simulation');
 const [fast,stock,sim]=[a,s,m].map(p=>handlingBench(p));
 assert.ok(fast.yaw100>stock.yaw100&&stock.yaw100>sim.yaw100);
 assert.ok(fast.recoveryMs<stock.recoveryMs&&stock.recoveryMs<sim.recoveryMs);
 assert.ok(s.assist>m.assist&&s.bar>m.bar);
 s.rate=9;assert.equal(handlingProfile().rate,14);assert.equal(handlingProfile('legacy'),null);
});
test('GT contacts share the friction budget and transfer load to the outside springs',()=>{
 const s=createDynamics(),tuning=handlingProfile(),spec=cars[0];
 for(const w of s.wheels)w.omega=20/.335;
 for(let i=0;i<25;i++){
   contactFrame(s,spec,0,0,0,()=>0,1/60,1,tuning);
   advanceDynamics(s,spec,20,{tuning,steer:.32,grip:1,gas:.35,brake:0,engine:0,boost:0,assisted:true},1/60);
   for(const w of s.wheels)assert.ok(Math.hypot(w.fx,w.fy)<=w.load*1.081);
 }
 assert.ok(s.wheels[0].load>s.wheels[1].load);assert.ok(s.suspension.roll>0);
});
test('a heavier rival absorbs more of the GT closing velocity, a parallel tap costs little',()=>{
 function hit(mass,speed){
   const physics=new ArcadePhysics(1),p={v:20,x:0,z:0,th:0,mv:0};
   physics.player.mass=1460;physics.player.updateMassProperties();
   assert.ok(physics.move(p,[{x:0,z:4.32,heading:0,speed,mass}],1/60,true));
   return p.v;
 }
 assert.ok(hit(2000,0)<hit(950,0));assert.ok(hit(1500,19)>19);
});
test('Sport builds steering sooner while equal input at five rates gives the same end state',()=>{
 const a=handlingBench(),b=handlingBench(handlingProfile());
 assert.ok(b.steer90Ms<a.steer90Ms&&b.yawThresholdMs<a.yawThresholdMs);
 assert.ok(b.cadence.every(row=>row.tick===240&&row.kmh===b.cadence[0].kmh&&Math.abs(row.residualYaw)<.2));
});
