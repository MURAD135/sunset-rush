export const cupTracks=[0,3,10];
export const eventTitle={
  loan:'تجربة قيادة',time:'ضد الساعة',drift:'تحدي الانجراف',free:'قيادة حرة',cup:'كأس الساحل'
};
export function normalizeEvents(data={}){
  if(!data||Array.isArray(data)||typeof data!=='object')throw Error('Invalid event progress');
  const places=Array.isArray(data.places)?data.places.slice(0,3):[];
  if(places.some(p=>!Number.isInteger(p)||p<1||p>5))throw Error('Invalid championship places');
  const records={};
  for(const [key,value] of Object.entries(data.records||{})){
    if(!/^(time|drift)-(10|[0-9])$/.test(key)||!Number.isFinite(value)||value<0||value>1e8)throw Error('Invalid solo result');
    records[key]=value;
  }
  const result={places,records};
  if(data.series){
    result.series={};
    for(const key of ['alpine','endurance']){
      const p=data.series[key]||[];
      if(!Array.isArray(p)||p.length>3||p.some(v=>!Number.isInteger(v)||v<1||v>5))throw Error('Invalid series standings');
      result.series[key]=[...p];
    }
  }
  return result;
}
export function cupPoints(places){return places.reduce((n,p)=>n+[10,7,5,3,1][p-1],0);}
export function finishHeat(progress,index,place){
  if(index!==progress.places.length||index>=cupTracks.length||!Number.isInteger(place)||place<1||place>5)return 0;
  progress.places.push(place);
  if(progress.places.length<cupTracks.length)return 0;
  return 80+cupPoints(progress.places)*4;
}
export function recordSolo(progress,kind,track,value){
  const key=kind+'-'+track,previous=progress.records[key];
  if(previous===undefined||(kind==='time'?value<previous:value>previous))progress.records[key]=value;
  return progress.records[key];
}

export const seriesRules={
 coast:{tracks:cupTracks,laps:2},
 alpine:{tracks:[2,6,9],laps:3,difficulty:1,previous:'coast',name:'Alpine Trophy'},
 endurance:{tracks:[4,8,10],laps:5,difficulty:2,previous:'alpine',name:'Endurance Masters'}
};
export function seriesPlaces(events,key){return key==='coast'?events.places:events.series?.[key]||[];}
export function canEnterSeries(events,key){
 const rule=seriesRules[key];return !!rule&&seriesPlaces(events,key).length<3&&(!rule.previous||seriesPlaces(events,rule.previous).length===3);
}
export function scoreSeries(events,key,index,place){
 if(!canEnterSeries(events,key))return 0;
 if(key==='coast')return finishHeat(events,index,place);
 events.series??={alpine:[],endurance:[]};
 return finishHeat({places:events.series[key]},index,place)*(key==='endurance'?3:2);
}
