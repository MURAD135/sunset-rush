const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
// Sport adds faster centering/countersteer. Classic remains the exact legacy response.
export function steeringResponse(current,target,speed,drift,dt,sport=false,tuning=null,source='keyboard'){
  if(tuning){
    if(source==='wheel')return target;
    const dynamic=tuning.name==='dynamic';
    const turnRate=source==='pad'?26:tuning.rate/(1+(dynamic?.019:.012)*Math.max(0,speed-24));
    const rate=target*current<0?(dynamic?30:23):Math.abs(target)<.01?tuning.centering:drift?Math.max(17,turnRate):turnRate;
    return current+(target-current)*-Math.expm1(-dt*rate);
  }
  if(!sport)return current+(target-current)*Math.min(1,dt*8);
  const rate=target*current<0?16:Math.abs(target)<.05?13:drift?11:10;
  return current+(target-current)*(1-Math.exp(-rate*dt));
}
// Decisions run at 10 Hz, independent of rendering/random cosmetic effects.
export class RivalPlanner {
  constructor(id){this.id=id;this.reset();}
  reset(){this.nextTick=0;this.lane=0;this.speedLimit=Infinity;this.decisions=0;}
  update(tick,self,traffic,width,curvatureSpeed,loopLength=Infinity){
    if(tick<this.nextTick)return;
    this.nextTick=tick+6;this.decisions++;
    const edge=width/2-2.6,preferred=clamp(self.preferred,-edge,edge);
    const lanes=[clamp(self.lane,-edge,edge),preferred,-edge,0,edge];
    let best=-Infinity,chosen=lanes[0],limit=curvatureSpeed;
    for(const lane of lanes){
      let score=-Math.abs(lane-preferred)*.08-Math.abs(lane-self.lane)*.16,cap=curvatureSpeed;
      for(const other of traffic){
        if(other.id===self.id)continue;
        let gap=other.distance-self.distance;
        // Traffic occupies the same road even when lap counters differ. Keep
        // unwrapped race progress authoritative; wrap only this local decision.
        if(Number.isFinite(loopLength)&&loopLength>0)gap-=Math.round(gap/loopLength)*loopLength;
        const crosses=(other.lane-self.lane)*(other.lane-lane)<0;
        if(crosses&&Math.abs(gap+(other.speed-self.speed)*.55)<8)score-=110;
        if(Math.abs(other.lane-lane)>3.1)continue;
        // Leave room for a car approaching from behind; avoid cutting across side-by-side cars.
        if(gap>-9&&gap<7)score-=100;
        if(gap>0&&gap<38){const closing=Math.max(0,self.speed-other.speed),ttc=gap/Math.max(1,closing);score-=Math.max(0,38-gap)*(ttc<2?3:1);cap=Math.min(cap,Math.max(10,other.speed+(gap-10)*.8));}
        if(gap<0&&gap>-28&&other.speed>self.speed+2)score-=30;
      }
      if(score>best){best=score;chosen=lane;limit=cap;}
    }
    this.lane=chosen;this.speedLimit=limit;
  }
}

const racecraft=[
 {grip:.92,reaction:.74,pace:.98},{grip:.97,reaction:.52,pace:1.02},
 {grip:.90,reaction:.87,pace:.96},{grip:.95,reaction:.64,pace:1},
 {grip:.96,reaction:.61,pace:1.01},{grip:.91,reaction:.80,pace:.99}
];
// Distance-limited braking envelope across sampled bends, in metres/second.
export function cornerEnvelope(id,speed,surface,difficulty,samples){
 const driver=racecraft[id],mu=surface*driver.grip*(.89+difficulty*.055);
 let target=65*driver.pace;
 for(const {distance,radius} of samples){
   const corner=Math.sqrt(Math.max(4,radius)*9.81*mu);
   const available=Math.max(0,distance-speed*driver.reaction);
   target=Math.min(target,Math.sqrt(corner*corner+2*9.81*mu*.88*available));
 }
 return target;
}
