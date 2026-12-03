import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cars} from '../src/catalogue.js';
import {normalizeEvents,scoreSeries,cupPoints} from '../src/events.js';
import {contactFrame,crossSectionHeight} from '../src/road-surface.js';
import {roadWetness} from '../src/wet-road.js';
import {createDynamics} from '../src/powertrain.js';
import {normalizeResults} from '../src/profile-data.js';

test('Highland Rallycross restores its seven-car results without changing older saves',()=>{
  const old={places:[],records:{},series:{alpine:[],endurance:[]}};
  const progress=normalizeEvents(old);assert.deepEqual(progress,old);
  assert.equal(scoreSeries(progress,'highlands',0,7),0);
  assert.equal(scoreSeries(progress,'highlands',1,3),0);
  const restored=normalizeEvents(JSON.parse(JSON.stringify(progress)));
  assert.ok(scoreSeries(restored,'highlands',2,1)>0);assert.equal(scoreSeries(restored,'highlands',2,1),0);
  assert.deepEqual(restored.series.highlands,[7,3,1]);
});
test('every Blender cockpit and road wheel has its own valid geometry',()=>{
  const fleet=JSON.parse(readFileSync(new URL('../src/assets/cabins.json',import.meta.url)));
  assert.equal(Object.keys(fleet).length,cars.length);
  for(const kind of ['seats','roof','glass','rim'])assert.ok(new Set(Object.values(fleet).map(car=>car[kind].xyz)).size>=7);
  for(const car of Object.values(fleet)){
    assert.ok(car.bodyIndices);
    for(const [kind,part] of Object.entries(car)){
      if(kind==='bodyIndices')continue;
      const vertices=Buffer.from(part.xyz,'base64').length/6,indices=Buffer.from(part.tri,'base64');
      assert.ok(vertices>0&&Number.isInteger(vertices));assert.equal(indices.length%6,0);
      for(let i=0;i<indices.length;i+=2)assert.ok(indices.readUInt16LE(i)<vertices);
    }
  }
});
test('bank and shoulder use the same tyre elevations and wheels unload in flight',()=>{
  const state=createDynamics(),car=cars[0];
  const height=(x,z)=>crossSectionHeight(6,x,z,-x-100,18);
  const s=contactFrame(state,car,-100,0,0,height,1/60);
  assert.ok(Math.abs(state.wheels[0].ground-state.wheels[1].ground)>.06);
  assert.equal(crossSectionHeight(6,-140,0,40,18),-.28);
  s.y+=1.3;contactFrame(state,car,-100,0,0,height,1/60);
  assert.ok(state.wheels.every(w=>w.normal===0));assert.ok(s.vy<0);
  assert.deepEqual([roadWetness(2,0),roadWetness(2,1),roadWetness(1,0)],[1,0,.62]);
});
test('a seven-car championship survives reload and pays its purse once',()=>{
  let e=normalizeEvents({places:[],records:{},series:{alpine:[],endurance:[]}});
  for(const [i,p] of [7,6].entries()){assert.equal(scoreSeries(e,'storm',i,p),0);e=normalizeEvents(e);}
  assert.ok(scoreSeries(e,'storm',2,1)>0);assert.equal(cupPoints(e.series.storm),10);
  assert.equal(scoreSeries(normalizeEvents(e),'storm',2,1),0);
  const row={id:'heat',at:1,track:10,car:0,mode:'simcade',laps:[60,61],time:121,grid:7,place:7,score:81};
  assert.deepEqual(normalizeResults([row]),[row]);assert.throws(()=>normalizeResults([{...row,grid:undefined}]));
});
test('a lateral impulse can overturn the car and its roof supports it at rest',()=>{
  const state=createDynamics(),step=()=>contactFrame(state,cars[0],0,0,0,()=>0,1/60);
  step().vr=8;
  for(let frame=0;frame<420;frame++)step();
  assert.ok(state.suspension.overturned);
  assert.ok(Math.abs(state.suspension.roll-Math.PI)<.02&&state.suspension.y>0);
  assert.ok(state.wheels.every(w=>w.normal===0));
});

test('the towerless arcade draws complete triangles from the shared baked geometry',()=>{
  const [vertices,triangles,wingEnd]=JSON.parse(readFileSync(new URL('../src/assets/quayside.json',import.meta.url)));
  const data=Buffer.from(vertices,'base64'),index=Buffer.from(triangles,'base64');
  assert.equal(data.length%9,0);assert.equal(index.length%6,0);
  assert.ok(wingEnd>0&&wingEnd<index.length/2);assert.equal(wingEnd%3,0);
  const shades=new Set();
  for(let i=0;i<data.length;i+=9)shades.add(data.readUIntBE(i+6,3));
  assert.ok(shades.size>10);
  for(let i=0;i<index.length;i+=2)assert.ok(index.readUInt16LE(i)<data.length/9);
});
