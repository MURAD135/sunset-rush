import { World, Body, Box, Vec3, Material, ContactMaterial, SAPBroadphase } from 'cannon-es';

export const FIXED_STEP = 1 / 60;
// Arcade steering remains intentionally assisted. Cannon resolves actual planar
// vehicle contacts; track edges are the existing analytical polar boundaries.
export class ArcadePhysics {
  constructor(rivalCount = 4) {
    this.world = new World({ gravity: new Vec3(0,0,0) });
    this.world.broadphase = new SAPBroadphase(this.world);
    this.world.solver.iterations = 8;
    const rubber = new Material('vehicle');
    this.world.addContactMaterial(new ContactMaterial(rubber,rubber,{friction:.03,restitution:.08}));
    const make = (kinematic) => {
      const body = new Body({mass:kinematic?0:1200,type:kinematic?Body.KINEMATIC:Body.DYNAMIC,material:rubber,linearDamping:0,angularDamping:1});
      body.addShape(new Box(new Vec3(1.08,.55,2.2)));
      body.linearFactor.set(1,0,1);body.angularFactor.set(0,0,0);body.fixedRotation=true;body.updateMassProperties();
      this.world.addBody(body);return body;
    };
    this.player=make(false);this.rivals=Array.from({length:rivalCount},()=>make(true));
    this.contacts=0;
  }
  move(player, rivals, dt = FIXED_STEP, finiteMass=false) {
    this.player.position.set(player.x,.65+(player.contactHeight||0),player.z);
    this.player.quaternion.setFromEuler(-(player.contactPitch||0),player.th,player.contactRoll||0,'YXZ');
    this.player.velocity.set(Math.sin(player.mv)*player.v,0,Math.cos(player.mv)*player.v);
    this.player.aabbNeedsUpdate=true;
    this.rivals.forEach((body,i)=>{
      const a=rivals[i];body.collisionResponse=!!a;
      if(!a){body.position.set(-10000-i*5,0,-10000);body.velocity.setZero();body.aabbNeedsUpdate=true;return;}
      body.position.set(a.x,.65+(a.height||0),a.z);body.quaternion.setFromAxisAngle(Vec3.UNIT_Y,a.heading);
      body.velocity.set(Math.sin(a.heading)*a.speed,0,Math.cos(a.heading)*a.speed);body.aabbNeedsUpdate=true;
    });
    this.world.step(dt);
    this.contacts=0;this.impact=null;
    for(const contact of this.world.contacts){
      const first=contact.bi===this.player;
      if(!first&&contact.bj!==this.player)continue;
      this.contacts++;
      let deltaV=Math.max(0,contact.multiplier*dt/this.player.mass);
      if(finiteMass){
        const other=first?contact.bj:contact.bi,relative=this.rivals.indexOf(other);
        const mass=rivals[relative]?.mass??other.mass;
        const share=mass/(this.player.mass+mass);
        const closing=(other.velocity.x-Math.sin(player.mv)*player.v)*contact.ni.x+
          (other.velocity.z-Math.cos(player.mv)*player.v)*contact.ni.z;
        deltaV=Math.max(0,(first?-1:1)*closing)*1.08*share;
      }
      if(this.impact&&this.impact.deltaV>=deltaV)continue;
      const arm=first?contact.ri:contact.rj,sin=Math.sin(player.th),cos=Math.cos(player.th);
      const normal=contact.ni,sign=first?-1:1;
      this.impact={deltaV,x:arm.x*cos-arm.z*sin,y:arm.y,z:arm.x*sin+arm.z*cos,
        side:sign*(normal.x*cos-normal.z*sin),up:sign*normal.y,forward:sign*(normal.x*sin+normal.z*cos)};
    }
    player.x=this.player.position.x;player.z=this.player.position.z;
    if(finiteMass&&this.impact){
      const hit=this.impact,a=player.mv-player.th;
      const forward=Math.cos(a)*player.v+hit.deltaV*hit.forward;
      const lateral=Math.sin(a)*player.v+hit.deltaV*hit.side;
      player.v=Math.max(0,Math.min(player.v,forward));
      hit.lateral=lateral;
      player.mv=player.th+Math.atan2(lateral,Math.max(1,forward));
    }else if(this.contacts)player.v=Math.min(player.v,Math.hypot(this.player.velocity.x,this.player.velocity.z));
    return this.contacts;
  }
}

export class FixedClock {
  constructor(step=FIXED_STEP,maxSteps=12){this.step=step;this.maxSteps=maxSteps;this.accumulator=0;this.droppedTime=0;this.revision=0;}
  get alpha(){return Math.max(0,Math.min(1,this.accumulator/this.step));}
  advance(elapsed,update){
    const duration=Number.isFinite(elapsed)?Math.max(0,elapsed):0;
    const accepted=Math.min(duration,this.step*this.maxSteps);
    this.droppedTime+=duration-accepted;
    this.accumulator+=accepted;
    let steps=0;
    while(this.accumulator+1e-10>=this.step&&steps<this.maxSteps){update(this.step);this.accumulator-=this.step;steps++;}
    this.accumulator=Math.max(0,this.accumulator);
    return steps;
  }
  reset(){this.accumulator=0;this.droppedTime=0;this.revision++;}
}
