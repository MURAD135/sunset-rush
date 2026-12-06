export const setupFields=[
 ['height','ارتفاع الهيكل','Ride height',-4,4,0,'cm'],
 ['spring','صلابة النوابض','Spring rate',75,130,100,'%'],
 ['final','نسبة التخفيض النهائية','Final drive',310,430,362,':1'],
 ['brakes','توزيع الفرملة الأمامي','Front brake bias',50,75,65,'%']
];
export function normalizeSetup(data={}){
 return Object.fromEntries(setupFields.map(([key,,,min,max,base])=>[key,Number.isFinite(data?.[key])?Math.min(max,Math.max(min,Math.round(data[key]))):base]));
}
export function normalizeSetups(values={}){
 const result={};for(let i=0;i<8;i++)if(values?.[i])result[i]=normalizeSetup(values[i]);return result;
}
export function setupEditor(root,canApply,persist,preview){
 let values=normalizeSetup();
 const controls=[];
 for(const [key,ar,en,min,max,,unit] of setupFields){
   const label=document.createElement('label'),input=document.createElement('input'),name=document.createElement('span'),out=document.createElement('output');
   input.type='range';input.min=min;input.max=max;input.step=1;
   name.textContent=ar+' / '+en;label.append(name,input,out);root.append(label);
   const display=()=>{input.value=values[key];out.textContent=(key==='final'?(values[key]/100).toFixed(2):values[key])+' '+unit;};
   input.oninput=()=>{values[key]=+input.value;display();preview(values);};controls.push(display);
 }
 const apply=document.createElement('button');apply.textContent='حفظ الضبط / Apply setup';apply.onclick=()=>{if(canApply())persist({...values});};root.append(apply);
 return {get:()=>({...values}),select:setup=>{values=normalizeSetup(setup);controls.forEach(fn=>fn());apply.disabled=!canApply();},refresh:()=>{apply.disabled=!canApply();}};
}
