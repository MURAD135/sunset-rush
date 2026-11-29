import test from 'node:test';
import assert from 'node:assert/strict';
import {contactFrame,roadHeight} from '../src/road-surface.js';
import {createDynamics} from '../src/powertrain.js';
import {cars} from '../src/catalogue.js';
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
