import {handlingProfile} from './handling.js';
import './handling-ui.css';

const camera=[
 ['cameraGain','استباق المنعطف',0,1.6,.05],['distance','مسافة المتابعة',.7,1.4,.05],
 ['cameraLag','تأخر المتابعة (ث)',.025,.18,.005],['shake','الاهتزاز',0,1,.05]
];
const labSettings=[
 ['rate','سرعة التوجيه',9,21,1],['stickDead','المنطقة الميتة للعصا',0,.25,.005],
 ['stickCurve','منحنى العصا',.8,2,.02],['wheelCurve','منحنى المقود',.8,1.6,.02],
 ['pedalDead','المنطقة الميتة للدواسات',0,.15,.005],['pedalCurve','منحنى الدواسات',.8,1.7,.02],
 ['engineResponse','نسبة العزم المتاح',.7,1,.01],['spring','صلابة النوابض',.8,1.2,.01],
 ['damping','تخميد التعليق',.8,1.2,.01],['grip','تماسك السطح',.8,1.1,.005],['assist','مساعدة الثبات',0,1.5,.01]
];
export function installHandlingUI({profile,select,lab}){
 const bar=document.createElement('div');
 bar.id='gtProfiles';
 bar.innerHTML=`<b dir="ltr">GT / GOLDEN COAST</b>
 <select id="gtMode" aria-label="نمط قيادة GT" dir="ltr">
 <option value="sport">Sport</option><option value="arcade">Arcade</option>
 <option value="simulation">Simulation</option><option value="legacy">Legacy · السابق</option></select>
 <button id="gtTune">${lab?'Handling Lab':'الكاميرا'}</button>`;
 document.querySelector('#menu .edition').replaceWith(bar);
 const dialog=document.createElement('dialog');
 dialog.id='gtSetup';dialog.dir='rtl';
 dialog.innerHTML=`<form method="dialog"><button aria-label="إغلاق">×</button><strong dir="ltr">GT / ${lab?'HANDLING LAB':'CAMERA'}</strong></form>
 <p>إعدادات تجربة مؤقتة · لا تؤثر على حفظ اللعبة</p>
 <section></section><button id="gtDefaults">استعادة ضبط النمط</button>`;
 document.body.append(dialog);
 const picker=bar.querySelector('select'),open=bar.querySelector('button'),rows=dialog.querySelector('section');
 function refresh(){
   rows.replaceChildren();
   const config=profile();
   open.disabled=!config&&!lab;
   dialog.querySelector('#gtDefaults').hidden=!config;
   if(!config){rows.textContent='النموذج القديم ثابت للمقارنة';return;}
   for(const [key,title,min,max,step] of lab?[...camera,...labSettings]:camera){
     const label=document.createElement('label');
     label.innerHTML=`<span>${title}</span><input dir="ltr" type="range" min="${min}" max="${max}" step="${step}" value="${config[key]}"><output>${config[key]}</output>`;
     const slider=label.querySelector('input');
     slider.oninput=()=>{config[key]=slider.valueAsNumber;label.lastChild.value=slider.value;};
     rows.append(label);
   }
 }
 if(profile()?.name==='dynamic'){
   picker.prepend(new Option('Dynamic','dynamic'));picker.value='dynamic';
 }
 const pausePicker=picker.cloneNode(true);pausePicker.value=picker.value;
 pausePicker.id='gtPauseMode';
 pausePicker.setAttribute('aria-label','GT / Golden Coast');
 document.getElementById('pzR').before(pausePicker);
 const settings=new Map([[picker.value,profile()]]);
 function change(name){
   if(!settings.has(name))settings.set(name,handlingProfile(name));
   picker.value=pausePicker.value=name;
   select(settings.get(name));refresh();
 }
 pausePicker.onchange=()=>{change(pausePicker.value);pausePicker.blur();};
 picker.onchange=()=>{change(picker.value);picker.blur();};
 dialog.querySelector('#gtDefaults').onclick=()=>{settings.delete(picker.value);change(picker.value);};
 open.onclick=()=>dialog.showModal();
 refresh();
 return dialog;
}
