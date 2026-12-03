import {cars} from './catalogue.js';
import {createDynamics,advanceDynamics} from './powertrain.js';
import {contactFrame} from './road-surface.js';
import {steeringResponse} from './driving.js';
import {ChaseCamera} from './presentation.js';
import {FixedClock,FIXED_STEP as dt} from './physics.js';

const rad=180/Math.PI,round=value=>Math.round(value*1000)/1000;
const flat=()=>0;
function vehicle(speed=0,tuning=null,wet=false){
 const state=createDynamics(),spec=cars[0];
 state.gear=speed>38?4:speed>17?3:speed>10?2:1;
 for(const w of state.wheels)w.omega=speed/.335;
 let steer=0,distance=0;
 return {state,get steer(){return steer},get speed(){return speed},get distance(){return distance},
   tick(target=0,gas=0,brake=0,handbrake=0){
     steer=steeringResponse(steer,target,speed,handbrake,dt,true,tuning,'keyboard');
     contactFrame(state,spec,190,distance,0,flat,dt,tuning?.spring??1,tuning);
     const next=advanceDynamics(state,spec,speed,{steer,gas,brake,handbrake,boost:0,engine:0,wing:1,assisted:true,
       grip:wet?.8:1,rainfall:wet?.55:0,wet,tuning},dt);
     distance+=(speed+next)*dt*.5;speed=next;
   }};
}

// An open-loop double pulse, followed by a straight settling interval.
export function laneChange(tuning,wet){
 const c=vehicle(26,tuning,wet);let heading=0,x=0,peakG=0;
 for(let i=0;i<180;i++){
   c.tick(i<72?.24*Math.sin(i*Math.PI/36):0,.15);
   heading+=c.state.yawRate*dt;
   x+=Math.sin(heading+c.state.slipAngle)*c.speed*dt;
   peakG=Math.max(peakG,Math.abs(c.state.ay)/9.81);
 }
 return {offset:round(x),peakG:round(peakG),residual:round(c.state.yawRate*rad)};
}

// The acceleration strip is level and unlimited so the 200 km/h test never crosses a bend.
export function handlingBench(tuning=null,wet=false){
 const result={},car=v=>vehicle(v,tuning,wet),launch=car(0);
 for(let i=1;i<=60*60;i++){
   launch.tick(0,1);
   if(launch.speed>.001)result.throttleMs??=round(i*dt*1000);
   if(i===30)result.halfSecondKmh=round(launch.speed*3.6);
   if(launch.speed>=100/3.6)result.to100??=round(i*dt);
   if(launch.speed>=200/3.6){result.to200=round(i*dt-result.to100);break;}
 }
 const brake=car(100/3.6);
 for(let i=0;i<600&&brake.speed>.1;i++)brake.tick(0,0,1);
 result.brakingM=brake.speed<=.1?round(brake.distance):null;
 const turn=car(20);
 for(let i=1;i<=60;i++){
   turn.tick(.45,.15);
   if(Math.abs(turn.state.yawRate)>.0001)result.steerMs??=round(i*dt*1000);
   if(turn.steer>=.45*.9)result.steer90Ms??=round(i*dt*1000);
   if(turn.state.yawRate>.20)result.yawThresholdMs??=round(i*dt*1000);
   if(i===6)result.yaw100=round(turn.state.yawRate*rad);
   if(i===18)result.yaw300=round(turn.state.yawRate*rad);
 }
 result.turnG=round(turn.state.ay/9.81);result.turnSlip=round(turn.state.slipAngle*rad);
 const drift=car(21);let stable=0,peak=0;
 for(let i=0;i<360;i++){
   drift.tick(i<30?.67:0,i<30?.25:0,0,i>=6&&i<30?1:0);
   peak=Math.max(peak,Math.abs(drift.state.slipAngle)*rad);
   if(i>=30){
     stable=Math.abs(drift.state.slipAngle)<2/rad&&Math.abs(drift.state.yawRate)<.08?stable+1:0;
     if(stable===12){result.recoveryMs=round((i-29-11)*dt*1000);break;}
   }
 }
 result.peakSlip=round(peak);
 for(const [name,v] of [['slow',12],['fast',34]]){
   const corner=car(v);
   for(let i=0;i<90;i++)corner.tick(v===12?.52:.18,.19);
   result[name]=[round(v*3.6),round(corner.speed*3.6),round(corner.state.ay/9.81)];
 }
 result.cadence=[];
 for(const hz of [30,60,120,144,240]){
   const clock=new FixedClock(),c=car(27),cam=new ChaseCamera(),pose={x:0,y:0,z:0,heading:0,direction:0,speed:25,boost:0,shake:0};
   cam.update(pose,0,0,0,tuning);pose.heading=pose.direction=.2;
   let tick=0,cameraMs=0,peakYaw=0;
   for(let f=1;f<=hz*4;f++){
     clock.advance(1/hz,()=>{c.tick(tick<120?.18*Math.sin(tick*Math.PI/30):0,.23);tick++;peakYaw=Math.max(peakYaw,Math.abs(c.state.yawRate));});
     cam.update(pose,0,1/hz,0,tuning);
     if(!cameraMs&&cam.heading>=.18)cameraMs=round(f*1000/hz);
   }
   result.cadence.push({hz,tick,cameraMs,kmh:round(c.speed*3.6),peakYaw:round(peakYaw*rad),residualYaw:round(c.state.yawRate*rad)});
 }
 return result;
}
