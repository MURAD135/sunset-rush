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
// Each contact measures the surface below its own spring mount. Integrate
// sprung heave, pitch and roll at the same fixed cadence as the drivetrain.
export function contactFrame(state,spec,x,z,heading,height,dt,springScale=1){
  const sn=Math.sin(heading),cs=Math.cos(heading),half=.80;
  const front=spec.wheelbase*(1-spec.frontWeight),rear=spec.wheelbase*spec.frontWeight;
  const s=state.suspension??={y:height(x,z),pitch:0,roll:0,vy:0,vp:0,vr:0};
  let force=0,pitchMoment=0,rollMoment=0,frontHeight=0,rearHeight=0;
  for(let i=0;i<4;i++){
    const f=i<2,arm=f?front:-rear,side=i%2===0?-half:half,w=state.wheels[i];
    w.x=x+arm*sn+side*cs;w.z=z+arm*cs-side*sn;
    const h=height(w.x,w.z);
    const deflection=h-(s.y+s.pitch*arm+s.roll*side);
    const terrainRate=w.ground===undefined?0:(h-w.ground)/dt;
    const velocity=s.vy+s.vp*arm+s.vr*side-Math.max(-9,Math.min(9,terrainRate));
    const rest=spec.mass*9.81*(f?spec.frontWeight:1-spec.frontWeight)*.5;
    w.normal=deflection<-.15?0:Math.max(0,rest+36000*springScale*deflection-3600*Math.sqrt(springScale)*velocity);
    w.ground=h;w.compression=Math.max(-.13,Math.min(.13,deflection));
    force+=w.normal;pitchMoment+=w.normal*arm;rollMoment+=w.normal*side;
    if(f)frontHeight+=h*.5;else rearHeight+=h*.5;
  }
  s.vy+=(force/spec.mass-9.81)*dt;s.vp+=pitchMoment/(spec.mass*spec.wheelbase**2*.24)*dt;
  s.vr+=rollMoment/(spec.mass*.75)*dt;
  s.y+=s.vy*dt;s.pitch+=s.vp*dt;s.roll+=s.vr*dt;
  s.grade=(frontHeight-rearHeight)/spec.wheelbase;return s;
}
