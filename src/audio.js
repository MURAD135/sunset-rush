// Original procedural audio. Seven persistent sources; no samples or network requests.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function engineVoice(speed,throttle,car=0){
  const gear=Math.min(5,Math.floor(Math.max(0,speed)/12));
  const rpm=clamp((speed-gear*12)/12,0,1);
  const electric=car===7;
  return {gear,frequency:(electric?110:48+[0,10,-7,14,8,-4,-16,0][car%8])+gear*9+rpm*(88+gear*7),
    gain:.018+clamp(throttle,0,1)*.027,cutoff:350+rpm*950+throttle*450,electric};
}
export class RaceAudio {
  constructor(context){
    this.context=context;this.nodes=[];this.sources=[];this.cueIndex=0;
    const make=type=>{const node=context[type]();this.nodes.push(node);return node;};
    this.master=make('createGain');this.master.gain.value=0;
    const limiter=make('createDynamicsCompressor');limiter.threshold.value=-12;limiter.ratio.value=8;
    this.master.connect(limiter);limiter.connect(context.destination);
    const voice=(type,filterType=null)=>{
      const source=make('createOscillator'),gain=make('createGain');source.type=type;gain.gain.value=0;
      let filter=null;if(filterType){filter=make('createBiquadFilter');filter.type=filterType;source.connect(filter);filter.connect(gain);}else source.connect(gain);
      gain.connect(this.master);source.start();this.sources.push(source);return {source,gain,filter};
    };
    const spectra=[[1,.58,.27,.38,.16,.08],[1,.28,.47,.13,.30,.12],[1,.81,.19,.41,.12,.27],[1,.39,.68,.28,.19,.27],[1,.29,.35,.18,.33,.21],[1,.53,.42,.28,.25,.17],[1,.73,.59,.40,.35,.25]];
    this.exhaustWaves=spectra.map(partials=>context.createPeriodicWave(new Float32Array(partials.length+1),Float32Array.from([0,...partials])));
    this.engine=voice('sawtooth','lowpass');this.harmonic=voice('triangle');this.boost=voice('sine');
    const noise=make('createBufferSource'),buffer=context.createBuffer(1,context.sampleRate,context.sampleRate),data=buffer.getChannelData(0);
    let seed=135;for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=seed/2147483648-1;}
    noise.buffer=buffer;noise.loop=true;
    const noiseBand=(type,freq)=>{const filter=make('createBiquadFilter'),gain=make('createGain');filter.type=type;filter.frequency.value=freq;gain.gain.value=0;noise.connect(filter);filter.connect(gain);gain.connect(this.master);return gain;};
    this.skid=noiseBand('bandpass',1800);this.rain=noiseBand('highpass',2400);noise.start();this.sources.push(noise);
    this.wind=noiseBand('lowpass',750);
    this.roadBed=noiseBand('bandpass',680);this.impactBed=noiseBand('lowpass',185);
    const echo=make('createDelay'),absorption=make('createBiquadFilter');
    echo.delayTime.value=.115;absorption.type='lowpass';absorption.frequency.value=1900;
    this.echoGain=make('createGain');this.echoGain.gain.value=0;
    this.engine.gain.connect(echo);this.harmonic.gain.connect(echo);
    echo.connect(absorption);absorption.connect(this.echoGain);this.echoGain.connect(this.master);
    this.rival=voice('triangle','lowpass');this.pan=make('createStereoPanner');
    this.rival.gain.disconnect();this.rival.gain.connect(this.pan);this.pan.connect(this.master);
    this.lastGear=0;this.effectsVolume=.8;
    this.cues=[voice('sine'),voice('sine')];
  }
  target(param,value,time=.06){param.setTargetAtTime(value,this.context.currentTime,time);}
  update({dynamic=false,active=false,muted=false,speed=0,throttle=0,car=0,nitro=false,drift=0,weather=0,load=0,rpm=0,gear=0,interior=false,tunnel=false,surface=0,mixer={engine:1,road:1,effects:1},nearest=null}={}){
    const v=engineVoice(speed,throttle,car);
    if(this.voiceCar!==car){
      if(v.electric)this.engine.source.type='sine';else this.engine.source.setPeriodicWave(this.exhaustWaves[car]);
      this.voiceCar=car;
    }
    this.effectsVolume=mixer.effects;
    if(rpm){const cylinders=[6,10,4,8,12,5,8,1][car];v.frequency=v.electric?85+rpm*.039:rpm*cylinders/120;v.cutoff=300+rpm*.17+throttle*550+load*420;}
    if(dynamic&&active){
      const pull=clamp(load*throttle,0,1);
      v.gain*=1+.29*pull;v.cutoff+=620*pull+160*clamp(speed/48,0,1);
      drift=Math.pow(clamp(drift,0,1),.8);
    }
    if(active&&gear&&this.lastGear&&gear!==this.lastGear)this.cue(105,.075,'triangle',.045);
    this.lastGear=gear;
    this.target(this.rival.source.frequency,48+(nearest?.speed||0)*2.2);
    this.target(this.rival.gain.gain,nearest?.distance<55?mixer.engine*.025/(1+nearest.distance*.13):0);
    this.target(this.pan.pan,nearest?.pan||0);this.target(this.wind.gain,mixer.road*.035*clamp(speed/55,0,1)**2);
    this.target(this.master.gain,active&&!muted?.7:0,.025);
    this.target(this.engine.source.frequency,v.frequency);this.target(this.harmonic.source.frequency,v.frequency*(v.electric?2: .5));
    this.target(this.echoGain.gain,tunnel?(interior?.19:.38):0,.12);
    this.target(this.roadBed.gain,[.009,.037,.021][surface]*mixer.road*clamp(speed/35,0,1)*(interior?.57:1));
    this.target(this.engine.filter.frequency,v.cutoff*(interior?.63:1));this.target(this.engine.gain.gain,mixer.engine*(v.electric?.008:v.gain));
    this.target(this.harmonic.gain.gain,mixer.engine*(v.electric?.025:v.gain*(.25+.24*load)));
    const turbo=(car===2||car===5)&&rpm>2200?load*throttle:0;
    this.target(this.boost.source.frequency,nitro?170+speed*3+load*50:590+turbo*720);
    this.target(this.boost.gain.gain,nitro?.018*mixer.effects:turbo*.008*mixer.engine);
    this.target(this.skid.gain,clamp(drift,0,1)*clamp(speed/35,0,1)*.065*mixer.road);this.target(this.rain.gain,weather*.025*mixer.road);
  }
  impact(speed,interior){
    if(speed<=4)return;
    const t=this.context.currentTime,g=this.impactBed.gain;
    g.cancelScheduledValues(t);g.setValueAtTime(.0001,t);
    g.linearRampToValueAtTime(Math.max(.00011,this.effectsVolume*clamp(speed/42,0,1)*(interior?.15:.21)),t+.007);
    g.exponentialRampToValueAtTime(.0001,t+(interior?.23:.14));
  }
  cue(frequency,duration,type='sine',volume=.1){
    const v=this.cues[this.cueIndex++%2],t=this.context.currentTime;
    v.source.type=type;v.source.frequency.setValueAtTime(frequency,t);
    v.gain.gain.cancelScheduledValues(t);v.gain.gain.setValueAtTime(0,t);
    v.gain.gain.linearRampToValueAtTime(Math.max(.00011,clamp(volume,0,.12)*this.effectsVolume),t+.008);
    v.gain.gain.exponentialRampToValueAtTime(.0001,t+Math.max(.02,duration));
  }
  silence(){this.target(this.master.gain,0,.01);}
  async suspend(){this.silence();try{await this.context.suspend();return true;}catch{return false;}}
  async resume(){try{await this.context.resume();return this.context.state==='running';}catch{return false;}}
  dispose(){for(const source of this.sources)source.stop();for(const node of this.nodes)node.disconnect();}
  diagnostics(){return {sources:this.sources.length,nodes:this.nodes.length,state:this.context.state};}
}
