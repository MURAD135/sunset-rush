// Sampled from simulated poses; playback never advances the race or its wallet.
const fields=['x','y','z','heading','wheel','steer','roll','pitch','speed','direction','boost','shake','rack','spin0','spin1','spin2','spin3'];
const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export class RaceReplay{
  constructor(count,seconds=30){
    this.count=count;this.hz=12;this.capacity=Math.ceil(seconds*this.hz)+1;
    this.buffer=new Float32Array(this.capacity*count*fields.length);
    this.poses=Array.from({length:count},()=>({}));this.reset();
  }
  reset(){this.next=0;this.length=0;this.tick=0;}
  capture(poses){
    if(this.tick++%5)return;
    let offset=this.next*this.count*fields.length;
    for(const car of poses)for(const key of fields)this.buffer[offset++]=car[key]||0;
    this.next=(this.next+1)%this.capacity;this.length=Math.min(this.length+1,this.capacity);
  }
  get duration(){return Math.max(0,(this.length-1)/this.hz);}
  sample(seconds){
    if(!this.length)return null;
    const frame=Math.min(this.length-1,Math.max(0,seconds*this.hz)),a=Math.floor(frame),b=Math.min(a+1,this.length-1),mix=frame-a;
    const oldest=(this.next-this.length+this.capacity)%this.capacity,stride=this.count*fields.length;
    let l=(oldest+a)%this.capacity*stride,r=(oldest+b)%this.capacity*stride;
    for(const car of this.poses)for(const key of fields){
      const from=this.buffer[l++],to=this.buffer[r++];car[key]=from+((key==='heading'||key==='direction')?angleDelta(from,to):to-from)*mix;
    }
    return this.poses;
  }
}
