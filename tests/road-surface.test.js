import test from 'node:test';
import assert from 'node:assert/strict';
import {chassisImpulse,contactFrame,roadHeight} from '../src/road-surface.js';
import {createDynamics} from '../src/powertrain.js';
import {cars} from '../src/catalogue.js';
import {standingWater} from '../src/wet-road.js';
import {advanceDynamics} from '../src/powertrain.js';
test('oblique impacts excite yaw, roll and pitch and nose-over landings unload all wheels',()=>{
 const state=createDynamics(),spec=cars[0],road=()=>0;
 contactFrame(state,spec,0,0,0,road,1/60);
 const s=state.suspension;
 chassisImpulse(s,spec,{x:.8,y:-.38,z:1.5,side:-.6,up:.4,forward:-.69,deltaV:9});
 assert.ok(Math.abs(s.vp)>.5&&Math.abs(s.vr)>.5&&Math.abs(s.yawRate)>.5);
 Object.assign(s,{pitch:Math.PI-.07,roll:.08,y:1.1,vy:-1,vp:0,vr:0});
 for(let i=0;i<300;i++)contactFrame(state,spec,0,0,0,road,1/60);
 assert.ok(s.overturned&&Number.isFinite(s.pitch)&&s.y>0);
 assert.ok(state.wheels.every(w=>w.normal===0));
});
test('tire force builds over rolling distance and clears on loss of contact',()=>{
 const state=createDynamics(),input={steer:.7,gas:0,brake:0,boost:0,grip:1,engine:0,manual:true};
 const tick=()=>{state.lateral=state.ay=state.yawRate=state.ax=0;advanceDynamics(state,cars[0],18,input,1/120);};
 tick();const first=state.wheels[0].fy;
 for(let n=0;n<10;n++)tick();
 assert.ok(first>0&&state.wheels[0].fy>first*2);
 state.wheels[0].normal=0;tick();
 assert.equal(state.wheels[0].fy,0);assert.equal(state.wheels[0].contactSlip,0);
});
test('the bump stop adds support only near the end of suspension travel',()=>{
 const load=depth=>{
   const state=createDynamics(),flat=()=>0;
   contactFrame(state,cars[0],0,0,0,flat,1/120);state.suspension.y=-depth;
   contactFrame(state,cars[0],0,0,0,flat,1/120);return state.wheels[0].normal;
 };
 assert.ok(Math.abs(load(.06)-load(0)-2160)<.01);
 assert.ok(load(.13)-load(.07)>4000);
});
test('a damaged corner loses damping during a landing and repair restores the force',()=>{
  const load=damage=>{
    const state=createDynamics(),road=()=>0;
    contactFrame(state,cars[0],0,0,0,road,1/120);
    state.suspension.vy=-.65;state.wheels[0].damperDamage=damage;
    contactFrame(state,cars[0],0,0,0,road,1/120);
    return state.wheels.map(w=>w.normal);
  };
  const healthy=load(0),damaged=load(.8);
  assert.ok(damaged[0]<healthy[0]-1000);
  assert.deepEqual(damaged.slice(1),healthy.slice(1));
});
test('standing water reduces tire force locally and a wing adds grounded load',()=>{
  function sample(x,z,wing=0){
    const state=createDynamics();state.wheels.forEach(w=>{w.x=x;w.z=z;w.omega=45/.335;});
    advanceDynamics(state,cars[0],40,{steer:.6,gas:0,brake:0,handbrake:0,boost:0,grip:1,engine:0,manual:true,rainfall:1,wing},1/60);
    return state.wheels[0];
  }
  assert.equal(standingWater(8,0,0),0);
  const puddle=sample(8,0),dry=sample(-8,0);
  assert.ok(puddle.water>.95&&dry.water===0);assert.ok(puddle.fy<dry.fy);
  assert.ok(sample(-8,0,2).load>dry.load);
});
test('four suspension mounts settle to a banked climb and lose load over a drop',()=>{
 const state=createDynamics(),spec=cars[0],surface=(x,z)=>2+.06*x+.14*z;
 for(let i=0;i<360;i++)contactFrame(state,spec,0,0,0,surface,1/60);
 assert.ok(Math.abs(state.suspension.pitch-.14)<.002);
 assert.ok(Math.abs(state.suspension.roll-.06)<.002);
 assert.ok(Math.abs(state.wheels.reduce((n,w)=>n+w.normal,0)-spec.mass*9.81)<1);
 contactFrame(state,spec,0,0,0,(x,z)=>surface(x,z)-(x>0&&z>0?1:0),1/60);
 assert.equal(state.wheels[1].normal,0);assert.ok(state.wheels[0].normal>0);
 assert.equal(roadHeight(10,170,0),0);assert.ok(roadHeight(10,-170,0)>5);
});
