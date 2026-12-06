import {wheelValues} from './wheel-input.js';
const codes={ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r',ArrowUp:'g',KeyW:'g',ArrowDown:'b',KeyS:'b',Space:'h',ShiftLeft:'n',ShiftRight:'n',KeyE:'n'};
const blank=()=>({l:0,r:0,g:0,b:0,h:0,n:0});
export function readGamepad(pad,tuning){
  const k=blank();if(!pad?.connected)return k;
  const raw=pad.axes[0]||0,dead=tuning?.stickDead??.14;
  const axis=Math.sign(raw)*Math.pow(Math.max(0,(Math.abs(raw)-dead)/(1-dead)),tuning?.stickCurve??1);
  k.l=Math.max(0,-axis,pad.buttons[14]?.value||0);k.r=Math.max(0,axis,pad.buttons[15]?.value||0);
  k.g=Math.max(pad.buttons[7]?.value||0,pad.buttons[0]?.value||0);
  k.b=pad.buttons[6]?.value||0;k.h=pad.buttons[1]?.value||0;k.n=pad.buttons[2]?.value||0;
  return k;
}
export function installInput(target,{pause,recover,camera,onBlur,wheel=()=>null,handling=()=>null,shift=()=>{}}){
  const held=new Set(),touch=new Map();let lastUp=false,lastDown=false,lastStart=false,lastRecover=false,lastCamera=false;
  const clear=()=>{held.clear();touch.clear();Object.assign(target,blank());};
  addEventListener('keydown',e=>{
    if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
    if(codes[e.code]){held.add(e.code);e.preventDefault();}
    if(!e.repeat){if(e.code==='Escape')pause();if(e.code==='KeyR')recover();if(e.code==='KeyC')camera();}
  });
  addEventListener('keyup',e=>held.delete(e.code));
  for(const button of document.querySelectorAll('#ctl button[data-k]')){
    button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);touch.set(e.pointerId,button.dataset.k);});
    for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,e=>touch.delete(e.pointerId));
  }
  addEventListener('blur',()=>{clear();onBlur();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){clear();onBlur();}});
  addEventListener('gamepaddisconnected',clear);
  return {clear,poll(){
    const pads=Array.from(navigator.getGamepads?.()||[]),config=wheel(),wheelPad=config&&pads[config.port];
    const useWheel=!!wheelPad?.connected,pad=useWheel?wheelPad:pads.find(p=>p?.connected);
    const tuning=handling();
    Object.assign(target,{clutch:0},useWheel?wheelValues(pad,config):readGamepad(pad,tuning));
    target.source=useWheel?'wheel':pad?'pad':'keyboard';
    if(tuning&&pad){
      if(useWheel)for(const k of ['l','r'])target[k]**=tuning.wheelCurve;
      for(const k of ['g','b'])target[k]=Math.max(0,(target[k]-tuning.pedalDead)/(1-tuning.pedalDead))**tuning.pedalCurve;
    }
    const up=useWheel&&pad.buttons[config.up]?.pressed,down=useWheel&&pad.buttons[config.down]?.pressed;
    if(up&&!lastUp)shift(1);if(down&&!lastDown)shift(-1);lastUp=up;lastDown=down;
    const press=action=>{target[action]=1;if(action==='l'||action==='r')target.source='keyboard';};
    for(const code of held)press(codes[code]);for(const action of touch.values())press(action);
    const start=!useWheel&&!!pad?.buttons[9]?.pressed, back=!useWheel&&!!pad?.buttons[8]?.pressed, cam=!useWheel&&!!pad?.buttons[3]?.pressed;
    if(start&&!lastStart)pause();if(back&&!lastRecover)recover();if(cam&&!lastCamera)camera();
    lastStart=start;lastRecover=back;lastCamera=cam;
  }};
}
