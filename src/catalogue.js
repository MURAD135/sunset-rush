// Fictional homologation data. Units are kg, N·m, rpm, wheelbase in metres.
export const cars = [
  ['GT · V6',1460,420,6800,'RWD',.53,2.70],
  ['Hyper · V10',1330,610,8500,'AWD',.43,2.66],
  ['Rally · I4',1240,365,6900,'AWD',.58,2.54],
  ['Berlinetta · V8',1420,540,7900,'RWD',.44,2.64],
  ['Tourer · V12',1610,650,7400,'RWD',.51,2.80],
  ['Sportback · I5',1510,390,6600,'FWD',.61,2.68],
  ['Muscle · V8',1730,600,6200,'RWD',.56,2.84],
  ['Electric · EV',1890,720,16000,'AWD',.49,2.88],
].map(([name,mass,torque,redline,drive,frontWeight,wheelbase])=>({name,mass,torque,redline,drive,frontWeight,wheelbase}));
export const paints=[['#ffd700',300],['#c9d2dc',300],['#ff2ec4',400]];
export function offer(kind,id,stats,levels,balance){
  let price=0,owned=true;
  if(kind==='car'){price=[800,1200][id-6]||0;owned=id<6||stats.cu.includes(id)}
  if(kind==='paint'){price=paints[id][1];owned=stats.o.includes(id)}
  if(kind==='upgrade'){owned=levels[id]>=3;price=owned?0:Math.round([150,300,500][levels[id]]*(id>2?1.4:1))}
  return {kind,id,owned,price,missing:owned?0:Math.max(0,price-balance),canBuy:!owned&&balance>=price};
}
