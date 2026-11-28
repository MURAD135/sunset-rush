import test from 'node:test';
import assert from 'node:assert/strict';
import {cupPoints,finishHeat,normalizeEvents,recordSolo} from '../src/events.js';
import {encodeSave,decodeSave,normalizeValue} from '../src/save-system.js';
test('cup completion pays once and reloads the exact round and solo records',()=>{
 const e=normalizeEvents();
 assert.equal(finishHeat(e,0,2),0);assert.equal(finishHeat(e,0,1),0);
 assert.equal(finishHeat(e,1,3),0);assert.equal(finishHeat(e,2,1),168);
 assert.equal(finishHeat(e,2,1),0);assert.equal(cupPoints(e.places),22);
 assert.equal(recordSolo(e,'time',10,44),44);assert.equal(recordSolo(e,'time',10,46),44);
 assert.equal(recordSolo(e,'drift',2,30),30);assert.equal(recordSolo(e,'drift',2,45),45);
 const data={'sunset-events':normalizeValue('sunset-events',JSON.stringify(e))};
 assert.deepEqual(JSON.parse(decodeSave(encodeSave(data,1)).data['sunset-events']),e);
 assert.throws(()=>normalizeEvents({places:[0]}));assert.throws(()=>normalizeEvents({records:{'time-4':-5}}));
});
