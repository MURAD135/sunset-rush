import {standingWater} from './wet-road.js';
const g=9.81, radius=.335, ratios=[3.45,2.18,1.58,1.22,1,.81], finalDrive=3.62;
const gtRatios=[3.32,2.22,1.63,1.28,1.03,.84];
const limit=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
export function createDynamics(){
  return {gear:1,rpm:900,ax:0,ay:0,lateral:0,yawRate:0,shiftTime:0,slipAngle:0,
    wheels:Array.from({length:4},()=>({omega:0,slip:0,contactSlip:0,load:0,fx:0,fy:0,travel:0,travelRate:0,temp:42,wear:0,damperDamage:0}))};
}
export function changeGear(state,delta,duration=.17){if(!state.shiftTime){state.gear=limit(state.gear+delta,1,6);state.shiftTime=duration;}}
export function engineTorque(spec,rpm){
  const n=limit(rpm/spec.redline,0,1);
  if(spec.drive==='AWD'&&spec.redline>10000)return spec.torque*Math.min(1,.37/Math.max(.01,n));
  return spec.torque*(.62+.40*Math.sin(Math.PI*n*.96)-.12*n*n);
}
// Resolve longitudinal and lateral forces against the four sprung contacts.
export function advanceDynamics(state,spec,speed,input,dt){
  const tuning=input.tuning,dynamic=tuning?.name==='dynamic';
  const {wheels}=state,ev=spec.redline>10000,split=spec.drive==='AWD'?.5:spec.drive==='FWD'?1:0;
  const wheelSpeed=(wheels[0].omega+wheels[1].omega)*.5*split+(wheels[2].omega+wheels[3].omega)*.5*(1-split);
  const transmission=tuning?gtRatios:ratios;
  const follow=(from,to,tau)=>from+(to-from)*-Math.expm1(-dt/tau);
  const gas=state.throttle=tuning?follow(state.throttle??0,input.gas,tuning.throttleTime):input.gas;
  const brake=state.brake=tuning?follow(state.brake??0,input.brake,tuning.brakeTime):input.brake;
  const hand=state.hand=tuning?follow(state.hand??0,Number(input.handbrake||0),input.handbrake?.048:.082):Number(input.handbrake||0);
  let ratio=ev?8.4*(input.finalDrive??finalDrive)/finalDrive:transmission[state.gear-1]*(input.finalDrive??finalDrive);
  state.rpm=limit(wheelSpeed*ratio*30/Math.PI,ev?0:900,spec.redline);
  state.shiftTime=Math.max(0,state.shiftTime-dt);
  if(!input.reverse&&!ev&&!input.manual&&!state.shiftTime){
    // Hold a lower gear under load. Require headroom after a downshift to prevent hunting.
    const hardPull=dynamic&&gas>.7;
    const upshift=hardPull?.956:tuning?.92:.9;
    const lowerRpm=state.gear>1?state.rpm*transmission[state.gear-2]/transmission[state.gear-1]:Infinity;
    const kickdown=hardPull&&lowerRpm<spec.redline*.815&&hand<.15;
    if(state.rpm>spec.redline*upshift&&state.gear<6)changeGear(state,1,tuning?.shift);
    else if(state.gear>1&&(kickdown||state.rpm<spec.redline*(tuning?(gas>.65?.48:.31):.35)))changeGear(state,-1,tuning?.shift);
    ratio=transmission[state.gear-1]*(input.finalDrive??finalDrive);
  }
  if(input.reverse)ratio=ev?8.4:3.16*finalDrive;
  const precision=dynamic?1.1-.18*limit((speed-15)/30,0,1):1;
  const steer=input.steer*(1-.16*(input.damage||0))*.48*precision/(1+speed*.042);
  state.steerAngle=steer;
  // Stock GT V6, normalized at the rated torque peak. No extra boost hardware.
  const n=state.rpm/spec.redline;
  const torque=tuning&&!ev?spec.torque*(1-.88*(n-.51)**2)*tuning.engineResponse:engineTorque(spec,state.rpm);
  const front=spec.wheelbase*(1-spec.frontWeight),rear=spec.wheelbase*spec.frontWeight;
  const cg=(spec.cg??.49)+(input.rideHeight||0);
  const pressure=.5*1.225*speed*speed,wing=input.wing||0;
  const downforce=pressure*((spec.downforceArea??.2)+wing*.12);
  const frontLoad=limit(spec.mass*(g*spec.frontWeight-state.ax*cg/spec.wheelbase),spec.mass*g*.2,spec.mass*g*.8);
  // Equal and opposite clutch bias conserves axle torque and resists wheel spin.
  const bias=(left,right)=>limit((right.omega-left.omega)*2.8,-spec.torque*.16,spec.torque*.16);
  const locking=[bias(wheels[0],wheels[1])*split,bias(wheels[2],wheels[3])*(1-split)];
  let sumX=0,sumY=0,moment=0;
  for(let i=0;i<4;i++){
    const w=wheels[i],isFront=i<2,side=i%2===0?-1:1,arm=isFront?front:-rear;
    const staticWeight=spec.mass*g*(isFront?spec.frontWeight:1-spec.frontWeight)*.5;
    const normal=w.normal??staticWeight;
    const aero=downforce*(isFront?.42:.58)*.5;
    const load=normal<=0?0:tuning&&state.suspension?normal+aero:Math.max(0,normal-staticWeight+(isFront?frontLoad:spec.mass*g-frontLoad)*.5-side*state.ay*spec.mass*cg/3.2+aero);
    const angle=isFront?steer:0;
    const slipAngle=angle-Math.atan2(state.lateral+arm*state.yawRate,Math.max(2.5,speed));
    const thermal=1-Math.min(.13,Math.max(0,50-w.temp)*.0015+Math.max(0,w.temp-94)*.002);
    w.water=w.x===undefined?0:standingWater(w.x,w.z,input.rainfall);
    if(w.water&&input.onAsphalt&&!input.onAsphalt(w.x,w.z))w.water=0;
    const wetGrip=1-.28*w.water*Math.min(1,speed/38);
    // Loaded tires take a finite rolling distance to build cornering force.
    const loadRatio=load/staticWeight,relaxation=tuning?tuning.relaxation*(.8+.2*Math.min(2,loadRatio)):.32+.12*Math.min(2,loadRatio);
    const response=-Math.expm1(-Math.max(2,speed)*dt/relaxation);
    w.contactSlip=load>0?w.contactSlip+(slipAngle-w.contactSlip)*response:0;
    const loadSensitivity=limit(1-.065*(loadRatio-1),.84,1.08);
    const cap=load*(tuning?.grip??1)*loadSensitivity*input.grip*thermal*wetGrip*(1-.19*w.wear)*(isFront||!input.handbrake||tuning?1:.52);
    const slipDemand=w.contactSlip*(tuning?.cornering??7.5)*Math.min(1,speed/3);
    let lateral=tuning?0:cap*Math.tanh(w.contactSlip*7.5)*Math.min(1,speed/3);
    const longitudinal=Math.sqrt(Math.max(0,cap*cap-lateral*lateral));
    let driveTorque=torque*ratio*.91*(isFront?split:1-split)*.5*gas*(1+.05*input.engine)*(1-.25*(input.damage||0));
    if(state.rpm>=spec.redline*.998)driveTorque=0;
    if(state.shiftTime)driveTorque*=tuning?Math.max(0,1-state.shiftTime/(tuning.shift*.4)):0;
    if(tuning&&input.assisted&&input.aids?.[1]!==false&&speed<9){
      driveTorque=Math.min(driveTorque,cap*radius*(1.4+.02*speed));
    }
    // Closed throttle back-drives the motor through the engaged gear.
    if(!state.shiftTime && wheelSpeed>3){
      const dragTorque=spec.torque*(ev?.115:tuning?.055:.036)*(state.rpm/spec.redline);
      driveTorque-=dragTorque*ratio*(isFront?split:1-split)*.5*(1-gas);
    }
    driveTorque*=1-(input.clutch||0);
    driveTorque-=side*locking[isFront?0:1];
    driveTorque+=input.boost*spec.mass*2.4*radius;
    let totalFx=0;
    // Integrate wheel inertia faster than the chassis to resolve low-speed slip.
    for(let n=0;n<8;n++){
      w.slip=(w.omega*radius-speed)/Math.max(2,speed);
      const brakeTorque=(isFront?(input.bias??.65):1-(input.bias??.65))*brake*spec.mass*g*radius*.68+(isFront?0:hand*(tuning?.handTorque??1600));
      const abs=input.assisted&&input.aids?.[0]!==false&&w.slip<-.13?.28:1,tc=input.assisted&&input.aids?.[1]!==false?1/(1+Math.max(0,w.slip-(tuning?.155:.12))*5):1;
      let fx;
      if(tuning){
        // Project the two slip demands together onto the available contact force.
        const traction=w.slip*10,combined=Math.hypot(traction,slipDemand);
        const scale=combined>1e-6?cap*Math.tanh(combined)/combined:cap;
        fx=traction*scale;lateral+=slipDemand*scale/8;
      }else fx=longitudinal*Math.tanh(w.slip*9);
      w.omega=Math.max(0,w.omega+(driveTorque*tc-brakeTorque*abs-fx*radius)/1.85*dt/8);
      totalFx+=fx/8;
    }
    const slipWork=Math.abs(totalFx*w.slip)*speed+Math.abs(lateral*slipAngle)*speed;
    const ambient=input.wet?19:25;
    w.temp=limit(w.temp+dt*(Math.min(130000,slipWork)*.00015-(w.temp-ambient)*(.009+speed*.00008+(input.wet?.008:0))),ambient,165);
    w.wear=limit(w.wear+Math.min(130000,slipWork)*dt*1.2e-9,0,1);
    w.load=load;w.fx=totalFx;w.fy=lateral;
    const travel=limit((load-spec.mass*g*(isFront?spec.frontWeight:1-spec.frontWeight)/2)/31000,-.085,.085);
    w.travelRate+=((travel-w.travel)*125-w.travelRate*17)*dt;w.travel+=w.travelRate*dt;
    sumX+=w.fx*Math.cos(angle)-lateral*Math.sin(angle);
    const fy=lateral*Math.cos(angle)+w.fx*Math.sin(angle);sumY+=fy;moment+=arm*fy;
  }
  const grounded=wheels.some(w=>w.load>0);
  const drag=pressure*((spec.dragArea??.65)+wing*.035)+(state.suspension?.overturned?spec.mass*g*.48:grounded?spec.mass*g*.014*Math.min(1,speed):0);
  state.ax=(sumX-drag)/spec.mass-g*(grounded?state.suspension?.grade||0:0)*(input.reverse?-1:1);state.ay=sumY/spec.mass;
  state.yawRate+=moment/(spec.mass*spec.wheelbase**2*(tuning?.yawInertia??.22))*dt;
  if(input.assisted&&input.aids?.[2]!==false){
    const saturation=limit((Math.abs(state.slipAngle)-.055)/.18,0,1);
    if(tuning){
      // Allow rotation on entry, then catch the slide as the lever comes up.
      const counter=dynamic?limit(input.steer*state.slipAngle*8,0,1):0;
      const gain=tuning.assist*saturation*(dynamic?5.4-4.35*hand+counter:4.8-2.1*hand);
      const target=limit(state.slipAngle*1.7,-.5,.5);
      // A small stability moment only after release at high speed. Preserve turn-in,
      // driver countersteer, handbrake rotation and free tire relaxation.
      const returning=(dynamic||tuning.name==='simulation')&&input.centered!==false&&!input.handbrake;
      const centered=returning?limit(1-Math.abs(input.steer)/.08,0,1):0;
      const fast=limit((speed-35)/15,0,1);
      const settle=centered*fast*1.1;
      state.yawRate*=Math.exp(-(.83+settle)*tuning.assist*dt);
      state.yawRate=follow(state.yawRate,target,1/Math.max(1e-9,gain));
    }else state.yawRate*=Math.exp(-.9*dt);
  }
  if(tuning&&dt>0){
    // Rotate velocity into the new body frame without manufacturing lateral energy.
    const angle=state.yawRate*dt,forward=speed+state.ax*dt,side=state.lateral+state.ay*dt;
    state.lateral=side*Math.cos(angle)-forward*Math.sin(angle);
    state.ax=(forward*Math.cos(angle)+side*Math.sin(angle)-speed)/dt;
  }else state.lateral+=(state.ay-speed*state.yawRate)*dt;
  if(speed<2){state.lateral*=.8;state.yawRate*=.8;}
  state.slipAngle=Math.atan2(state.lateral,Math.max(1,speed));
  return Math.max(0,speed+state.ax*dt);
}
