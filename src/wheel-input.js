const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export const axisNames=['right','left','gas','brake','clutch'];
export function axisBinding(rest,axes){
  let index=-1,movement=.22;
  axes.forEach((v,i)=>{const d=Math.abs(v-rest[i]);if(d>movement){index=i;movement=d;}});
  return index<0?null:[index,rest[index],axes[index]];
}
export function normalizeWheel(data){
  if(!data||!Number.isInteger(data.port)||data.port<0||data.port>15)return null;
  const result={port:data.port,deadZone:clamp(Number(data.deadZone)||0,0,.35)};
  for(const name of axisNames){
    const a=data[name];if(!a&&name==='clutch')continue;
    if(!Array.isArray(a)||a.length!==3||!Number.isInteger(a[0])||a[0]<0||a[0]>63||
        !a.slice(1).every(v=>Number.isFinite(v)&&Math.abs(v)<=1)||Math.abs(a[1]-a[2])<.2)return null;
    result[name]=a.slice();
  }
  for(const name of ['up','down'])if(Number.isInteger(data[name])&&data[name]>=0&&data[name]<128)result[name]=data[name];
  return result;
}
export function wheelValues(pad,config){
  function read(name,dead=0){
    const binding=config[name];if(!binding)return 0;
    const [axis,rest,end]=binding,value=pad.axes[axis];
    return Number.isFinite(value)?clamp(((value-rest)/(end-rest)-dead)/(1-dead),0,1):0;
  }
  return {l:read('left',config.deadZone),r:read('right',config.deadZone),g:read('gas'),b:read('brake'),clutch:read('clutch'),h:0,n:0};
}
export function installWheelSettings(root,initial,save){
  const ar=()=>document.documentElement.lang==='ar';
  const labels=[['وسّط المقود وارفع قدميك عن الدواسات','Center wheel and release pedals'],['أدر المقود بالكامل إلى اليمين','Turn fully right'],['أدر المقود بالكامل إلى اليسار','Turn fully left'],['اضغط الوقود بالكامل','Press throttle fully'],['اضغط الفرامل بالكامل','Press brake fully'],['اضغط القابض أو تخطّه','Press clutch or skip'],['اضغط زر رفع الترس أو تخطّه','Hold shift-up button or skip'],['اضغط زر خفض الترس أو تخطّه','Hold shift-down button or skip']];
  const text=(a,b)=>ar()?a:b;
  const select=root.querySelector('select'),status=root.querySelector('output'),[refresh,capture,skip,clear]=root.querySelectorAll('button');
  const dead=root.querySelector('input');dead.value=String(initial?.deadZone??.05);
  let config=initial,step=0,rest=[],draft=null;
  const pads=()=>Array.from(navigator.getGamepads?.()||[]).filter(p=>p?.connected);
  function list(){
    select.replaceChildren(...pads().map(p=>new Option(p.id,String(p.index))));
    if(config)select.value=String(config.port);step=0;draw();
  }
  function draw(){status.textContent=pads().length?labels[step][ar()?0:1]:text('صل المقود واضغط أحد أزراره ثم حدّث القائمة','Connect wheel, press a wheel button, then refresh');skip.hidden=step<5;}
  function next(ignore){
    const pad=pads().find(p=>p.index===Number(select.value));if(!pad){list();return;}
    if(step===0){rest=Array.from(pad.axes);draft={port:pad.index,deadZone:+dead.value};}
    else if(!ignore&&step<=5){
      const binding=axisBinding(rest,pad.axes);if(!binding){status.textContent=text('لم تتغير قراءة المحور، أعد المحاولة','No axis movement detected. Try again.');return;}
      draft[axisNames[step-1]]=binding;
    }else if(!ignore){const i=pad.buttons.findIndex(b=>b.pressed);if(i<0)return;draft[step===6?'up':'down']=i;}
    if(++step===labels.length){config=normalizeWheel(draft);save(config);step=0;draw();status.textContent=text('حُفظت المعايرة','Calibration saved');return;}
    draw();
  }
  refresh.onclick=list;select.onchange=()=>{step=0;draw();};capture.onclick=()=>next(false);skip.onclick=()=>next(true);
  clear.onclick=()=>{config=null;save(null);list();};dead.onchange=()=>{if(config){config.deadZone=+dead.value;save(config);}};
  root.ontoggle=()=>{if(root.open)list();};
}
