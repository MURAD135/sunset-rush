import test from 'node:test';
import assert from 'node:assert/strict';
import {Object3D} from 'three';
import {createPaintProbe} from '../src/paint-probe.js';

test('GT reflection cannot consume a main-view shadow refresh with the car hidden',()=>{
  const car=new Object3D(),inside=new Object3D(),screen={};
  inside.visible=false;
  let target=screen,fail=false;
  const renderer={
    shadowMap:{autoUpdate:false,needsUpdate:true},
    getRenderTarget:()=>target,setRenderTarget:t=>{target=t;},
    render(){
      assert.equal(car.visible,false);
      assert.equal(renderer.shadowMap.needsUpdate,false);
      if(fail)throw Error('interrupted reflection');
    }
  };
  const probe=createPaintProbe(renderer,new Object3D(),512);
  const update=()=>probe.update(1/60,true,car,inside,true);
  for(const pending of [true,false]){
    renderer.shadowMap.needsUpdate=pending;
    fail=!pending;
    if(fail)assert.throws(update,/interrupted reflection/);else update();
    assert.equal(target,screen);
    assert.equal(renderer.shadowMap.needsUpdate,pending);
    assert.equal(car.visible,true);
    assert.equal(inside.visible,false);
  }
});
