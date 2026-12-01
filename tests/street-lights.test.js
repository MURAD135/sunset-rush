import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Group} from 'three';
import {installStreetLights} from '../src/street-lights.js';

test('lamp handover preserves the shader light count and fades before relocation',()=>{
  const scene=new Scene(),rig=installStreetLights(scene);
  rig.build(new Group(),[-9,0,9].map(x=>({x,y:0,z:0})));
  function sample(x){
    rig.update(x,0,true);assert.ok(scene.children.every(l=>l.visible));
    return new Map(scene.children.map(l=>[l.position.x,l.intensity]));
  }
  const left=sample(-.01),right=sample(.01);
  assert.equal(left.get(0),right.get(0));assert.ok(left.get(0)>2);
  assert.ok(left.get(-9)<.001);assert.ok(right.get(9)<.001);
  const far=sample(200);assert.ok([...far.values()].every(i=>i===0));
});

