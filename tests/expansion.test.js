import test from 'node:test';
import assert from 'node:assert/strict';
import {axisBinding,normalizeWheel,wheelValues} from '../src/wheel-input.js';
import {normalizeSetup} from '../src/car-setup.js';
import {scoreSeries,canEnterSeries,normalizeEvents} from '../src/events.js';
test('inverted pedals, independent clutch and calibrated wheel center',()=>{
 const rest=[.08,1,1,1],right=axisBinding(rest,[.9,1,1,1]),left=axisBinding(rest,[-.8,1,1,1]);
 const config=normalizeWheel({port:0,right,left,gas:[1,1,-1],brake:[2,1,-1],clutch:[3,1,-1],deadZone:.08,up:5});
 assert.equal(wheelValues({axes:rest},config).g,0);
 assert.deepEqual(wheelValues({axes:[-.8,0,1,-1]},config),{l:1,r:0,g:.5,b:0,clutch:1,h:0,n:0});
 assert.equal(axisBinding(rest,rest),null);assert.equal(normalizeWheel({port:0}),null);
 assert.equal(normalizeSetup({height:100}).height,4);
});
test('successive championships unlock, persist and only award a final prize once',()=>{
 let career=normalizeEvents();assert.equal(canEnterSeries(career,'alpine'),false);
 for(const key of ['coast','alpine','endurance']){
   assert.equal(canEnterSeries(career,key),true);
   for(let i=0;i<3;i++){const prize=scoreSeries(career,key,i,2);assert.equal(prize>0,i===2);career=normalizeEvents(JSON.parse(JSON.stringify(career)));}
   assert.equal(scoreSeries(career,key,2,2),0);
 }
});
