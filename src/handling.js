// Only the opt-in GT preview selects these calibrations.
export function handlingProfile(name='sport'){
 if(name==='legacy')return null;
 return {name,rate:14,centering:18,stickDead:.075,stickCurve:1.28,wheelCurve:1,
   pedalDead:.025,pedalCurve:1.18,cameraLag:.065,cameraGain:1,distance:1,shake:.2,spring:1,bar:9000,damping:1,relaxation:.31,cornering:8.4,grip:1,yawInertia:.225,shift:.105,assist:1,throttleTime:.026,brakeTime:.019,handTorque:1420,engineResponse:1};
}
export function handlingStore(storage){
 const prefix='gt-test/';
 return {length:0,getItem:key=>storage.getItem(prefix+key),setItem:(key,value)=>storage.setItem(prefix+key,value)};
}
