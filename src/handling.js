// Only the opt-in GT preview selects these calibrations.
export function handlingProfile(name='sport'){
 if(name==='legacy')return null;
 const modes={
   arcade:{rate:18,centering:22,assist:1.32,cornering:9,relaxation:.265,grip:1.035,
     spring:1.06,bar:11200,damping:1.07,shift:.088,handTorque:1660,throttleTime:.018,stickCurve:1.14},
   dynamic:{rate:21,centering:25,assist:1.06,cornering:9.2,relaxation:.235,grip:1.025,
     spring:1.03,bar:10200,damping:1.04,shift:.082,handTorque:1550,throttleTime:.012,
     brakeTime:.016,stickCurve:1.12,pedalCurve:.94,cameraLag:.041,cameraGain:1.14,distance:.81,shake:.16},
   sport:{},
   simulation:{rate:12,centering:15,assist:.53,cornering:8,relaxation:.36,grip:.99,
     spring:.93,bar:6900,damping:.96,shift:.14,handTorque:1200,throttleTime:.035,stickCurve:1.4}
 };
 if(!Object.hasOwn(modes,name))throw new RangeError('Unknown GT calibration');
 return {name,rate:14,centering:18,stickDead:.075,stickCurve:1.28,wheelCurve:1,
   pedalDead:.025,pedalCurve:1.18,cameraLag:.065,cameraGain:1,distance:1,shake:.2,spring:1,bar:9000,damping:1,relaxation:.31,cornering:8.4,grip:1,yawInertia:.225,shift:.105,assist:1,throttleTime:.026,brakeTime:.019,handTorque:1420,engineResponse:1,...modes[name]};
}
export function handlingStore(storage){
 const prefix='gt-test/';
 return {length:0,getItem:key=>storage.getItem(prefix+key),setItem:(key,value)=>storage.setItem(prefix+key,value)};
}
