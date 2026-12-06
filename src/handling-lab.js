import {handlingBench,laneChange} from './handling-bench.js';
import {handlingProfile} from './handling.js';

function measurements(profile,wet){
 const b=handlingBench(profile,wet),lane=laneChange(profile,wet);
 return [
   ['0–100 · s',b.to100],['100–200 · s',b.to200],['100–0 · m',b.brakingM],
   ['Steering 90% · ms',b.steer90Ms],['Yaw @ 100 ms · °/s',b.yaw100],
   ['Camera 90% · ms',b.cadence[1].cameraMs],['Slalom · °/s',b.cadence[1].peakYaw],
   ['Lane change · m',lane.offset],['Lane change · g',lane.peakG],
   ['Slow · km/h',b.slow.slice(0,2).join(' → ')],['Fast · km/h',b.fast.slice(0,2).join(' → ')],
   ['Drift · °',b.peakSlip],['Recovery · ms',b.recoveryMs??'—']
 ];
}
export function installLab(dialog,profile){
 const tests=document.createElement('div');
 tests.innerHTML=`<hr><button id="gtBench">مقارنة على سطح مستوٍ</button>
 <select id="gtWet"><option>جاف</option><option>مبتل</option></select>
 <table dir="ltr"></table>`;
 dialog.append(tests);
 const table=tests.querySelector('table'),surface=tests.querySelector('select');
 dialog.addEventListener('input',()=>table.replaceChildren());
 dialog.querySelector('#gtDefaults').addEventListener('click',()=>table.replaceChildren());
 document.getElementById('gtMode').addEventListener('change',()=>table.replaceChildren());
 tests.querySelector('button').onclick=()=>{
   const modes=['legacy','arcade','sport','simulation'];
   if(document.querySelector('#gtMode option[value="dynamic"]'))modes.push('dynamic');
   const rows=modes.map(name=>measurements(name===profile()?.name?profile():handlingProfile(name),surface.selectedIndex===1));
   table.innerHTML='<tr><th>GT</th>'+modes.map(name=>'<th>'+name+'</th>').join('')+'</tr>'+
    rows[0].map(([key],i)=>'<tr><td>'+key+'</td>'+rows.map(r=>'<td>'+r[i][1]+'</td>').join('')+'</tr>').join('');
   table.scrollIntoView({block:'nearest'});
 };
 const live=document.createElement('pre');
 live.id='gtLive';live.dir='ltr';live.hidden=true;document.body.append(live);
 let time=0,hide=false;
 addEventListener('keydown',e=>{if(e.code==='F2'&&!e.repeat){e.preventDefault();hide=!hide;}});
 return (active,dt,car,d)=>{
   time+=dt;if(time<.1)return;time=0;
   live.hidden=!active||hide;if(live.hidden)return;
   const angle=x=>(x*180/Math.PI).toFixed(1),pct=x=>Math.round((x||0)*100),g=x=>(x/9.81).toFixed(2);
   live.textContent=[
     'GT / '+(profile()?.name||'legacy').toUpperCase()+'    F2    '+(dt*1000).toFixed(2)+' ms',
     Math.round(car.v*3.6)+' km/h   '+Math.round(d.rpm)+' rpm   G'+d.gear,
     'Gas '+pct(d.throttle)+'%   Brake '+pct(d.brake)+'%   Rack '+angle(d.steerAngle||0)+'°',
     'Yaw '+angle(d.yawRate)+'°/s    Slip '+angle(d.slipAngle)+'°',
     'Lat '+g(d.ay)+' g     Long '+g(d.ax)+' g',
     ...d.wheels.map((w,i)=>['FL','FR','RL','RR'][i]+'  '+Math.round(w.load)+' N    '+Math.round((w.compression||0)*1000)+' mm')
   ].join('\n');
 };
}
