// Fictional homologation data. Last columns are CdA, downforce area (m²)
// and center of mass above the road (m).
export const cars = [
  ['GT · V6',1460,420,6800,'RWD',.53,2.70,.66,.20,.49],
  ['Hyper · V10',1330,610,8500,'AWD',.43,2.66,.70,.68,.39],
  ['Rally · I4',1240,365,6900,'AWD',.58,2.54,.81,.16,.56],
  ['Berlinetta · V8',1420,540,7900,'RWD',.44,2.64,.63,.39,.43],
  ['Tourer · V12',1610,650,7400,'RWD',.51,2.80,.65,.19,.49],
  ['Sportback · I5',1510,390,6600,'FWD',.61,2.68,.72,.08,.54],
  ['Muscle · V8',1730,600,6200,'RWD',.56,2.84,.84,.09,.54],
  ['Electric · EV',1890,720,16000,'AWD',.49,2.88,.54,.15,.43],
].map(([name,mass,torque,redline,drive,frontWeight,wheelbase,dragArea,downforceArea,cg],index)=>({
  name,mass,torque,redline,drive,frontWeight,wheelbase,dragArea,downforceArea,cg,
  trackWidth:1.84*[1,1.08,.92,1.04,1.04,.97,1.06,1][index]
}));
export const paints=[['#ffd700',300],['#c9d2dc',300],['#ff2ec4',400]];
export function offer(kind,id,stats,levels,balance){
  let price=0,owned=true;
  if(kind==='car'){price=[800,1200][id-6]||0;owned=id<6||stats.cu.includes(id)}
  if(kind==='paint'){price=paints[id][1];owned=stats.o.includes(id)}
  if(kind==='upgrade'){owned=levels[id]>=3;price=owned?0:Math.round([150,300,500][levels[id]]*(id>2?1.4:1))}
  return {kind,id,owned,price,missing:owned?0:Math.max(0,price-balance),canBuy:!owned&&balance>=price};
}
