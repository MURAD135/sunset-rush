// Elevation in metres, measured around the existing centreline. The grid is level.
const profiles=[[0,1],[3,2],[11,2],[4,3],[1,2],[2,1],[22,2],[7,3],[14,2],[27,2],[8,2]];
export function roadHeight(index,x,z){
  const [rise,frequency]=profiles[index]||profiles[0];
  const a=Math.atan2(z,x);
  return rise*(1-Math.cos(a))*.5*(.63+.37*Math.cos(frequency*a+.35));
}
// Positive offset points away from the circuit centre. Elevation and corner bank
// are sampled for the road vertices, shoulder and each wheel contact alike.
export function crossSectionHeight(index,x,z,offset,width){
  const a=Math.atan2(z,x),taper=(1-Math.cos(a))*.5;
  const bank=[.018,.055,.072,.038,.023,.045,.082,.055,.095,.06,.05][index]||0;
  const verge=width*.5+4;
  const lateral=Math.max(-verge,Math.min(verge,offset));
  const pavement=roadHeight(index,x,z)+taper*(bank*(.75+.25*Math.sin(3*a))*lateral);
  const blend=Math.max(0,Math.min(1,(Math.abs(offset)-verge)/20));
  return pavement*(1-blend)-.28*blend;
}
// Apply a contact impulse in chassis coordinates. Positive pitch raises the nose.
export function chassisImpulse(s,spec,hit){
  const {x,y,z,side,up,forward}=hit;
  const kick=Math.min(16,hit.deltaV);
  s.vr+=kick*(x*up-y*side)/(.75);
  s.vp+=kick*(z*up-y*forward)/(.24*spec.wheelbase**2);
  s.yawRate=(s.yawRate||0)+kick*(z*side-x*forward)/(.32*spec.wheelbase**2);
}
// Each contact measures the surface below its own spring mount. Integrate
// sprung heave, pitch and roll at the same fixed cadence as the drivetrain.
export function contactFrame(state,spec,x,z,heading,height,dt,springScale=1,tuning=null){
  const sn=Math.sin(heading),cs=Math.cos(heading),half=(spec.trackWidth??1.6)*.5;
  const front=spec.wheelbase*(1-spec.frontWeight),rear=spec.wheelbase*spec.frontWeight;
  const s=state.suspension??={y:height(x,z),pitch:0,roll:0,vy:0,vp:0,vr:0};
  const cg=spec.cg??.5,sin=Math.sin(s.roll),cos=Math.cos(s.roll);
  const cp=Math.cos(s.pitch),sp=Math.sin(s.pitch),upright=cos*cp;
  // Read both ends of each anti-roll bar at the same instant.
  const corners=state.wheels,bar=tuning?.bar??0;
  const frontBar=bar*((corners[0].compression||0)-(corners[1].compression||0));
  const rearBar=bar*.78*((corners[2].compression||0)-(corners[3].compression||0));
  let contactArm=0,pitchContactArm=0,force=0,pitchMoment=0,rollMoment=0,frontHeight=0,rearHeight=0;
  for(let i=0;i<4;i++){
    const f=i<2,arm=f?front:-rear,side=i%2===0?-half:half,w=state.wheels[i];
    const lateral=side*cos+cg*sin;
    const mountY=side*sin-cg*cos,along=arm*cp-mountY*sp;
    w.x=x+along*sn+lateral*cs;w.z=z+along*cs-lateral*sn;
    const h=height(w.x,w.z);
    const deflection=h-(s.y+cg+arm*sp+mountY*cp);
    const terrainRate=w.ground===undefined?0:(h-w.ground)/dt;
    const velocity=s.vy+s.vp*along+s.vr*lateral*cp-Math.max(-9,Math.min(9,terrainRate));
    const rest=spec.mass*9.81*(f?spec.frontWeight:1-spec.frontWeight)*.5;
    const damping=(tuning?(velocity<0?3050:4120)*tuning.damping:3600)*Math.sqrt(springScale)*(1-(w.damperDamage||0)*.82);
    // Progressive elastomer stops engage in the last 45 mm of compression.
    const stopTravel=Math.min(.13,Math.max(0,deflection-.085));
    const bumpForce=1150000*stopTravel*stopTravel;
    const link=(i%2?-1:1)*(f?frontBar:rearBar);
    w.normal=upright<.2||deflection<-.15?0:Math.max(0,rest+36000*springScale*deflection+link+bumpForce-damping*velocity);
    w.ground=h;w.compression=Math.max(-.13,Math.min(.13,deflection));
    force+=w.normal;pitchMoment+=w.normal*along;rollMoment+=w.normal*lateral*cp;contactArm+=w.normal*mountY;pitchContactArm+=w.normal*(arm*sp+mountY*cp);
    // Roof and sill corners support the chassis when it lands on its side or roof.
    if(upright<.94)for(const [width,mount,overhang] of [[half+.14,.27-cg,.55],[half*.75,1.33-cg,-.18]]){
      const corner=Math.sign(side)*width,lever=corner*cos-mount*sin;
      const supportArm=arm+Math.sign(arm)*overhang,localY=corner*sin+mount*cos;
      const forward=supportArm*cp-localY*sp;
      const floor=height(x+forward*sn+lever*cs,z+forward*cs-lever*sn);
      const penetration=floor-(s.y+cg+supportArm*sp+localY*cp);
      if(penetration<=0)continue;
      const reaction=Math.max(0,penetration*66000-(s.vy+s.vp*forward+s.vr*lever*cp)*4600);
      force+=reaction;pitchMoment+=reaction*forward;rollMoment+=reaction*lever*cp;
    }
    if(f)frontHeight+=h*.5;else rearHeight+=h*.5;
  }
  if(upright>.5){
    const roadSlope=(frontHeight-rearHeight)/(spec.wheelbase*cp);
    pitchMoment+=pitchContactArm*Math.max(-.45,Math.min(.45,roadSlope));
    const w=state.wheels,crossSlope=(w[1].ground-w[0].ground+w[3].ground-w[2].ground)/(4*half*cos);
    rollMoment+=contactArm*Math.max(-.35,Math.min(.35,crossSlope));
  }
  // Sprung mass rotates under inertial moments. The resulting spring loads
  // already contain transfer, so the tire solver must not add it a second time.
  if(tuning&&upright>.5&&force>0){
    const supported=Math.min(spec.mass,force/9.81);
    pitchMoment+=supported*cg*state.ax;
    rollMoment+=supported*cg*state.ay;
  }
  s.vy+=(force/spec.mass-9.81)*dt;s.vp+=pitchMoment/(spec.mass*spec.wheelbase**2*.24)*dt;
  s.vr+=rollMoment/(spec.mass*.75)*dt;s.vr*=Math.exp(-.18*dt);
  s.vp*=Math.exp(-.18*dt);s.overturned=upright<0;
  s.yawRate=(s.yawRate||0)*Math.exp(-(upright>.5?2.3:.32)*dt);
  s.y+=s.vy*dt;s.pitch+=s.vp*dt;s.roll+=s.vr*dt;
  s.grade=(frontHeight-rearHeight)/spec.wheelbase;return s;
}
