// Annual Scopi imports are immutable source snapshots, independent of current KPI series.
export function historicalYears(records){return [...new Set(records.flatMap(k=>Object.keys(k.scopiHistory||{})))].map(Number).sort((a,b)=>b-a)}
export function historicalEntry(record,year){return record.scopiHistory?.[String(year)]??null}
export function historicalAchievement(entry,month){
 if(entry.warnings?.some(w=>w.month===month))return null;
 const pair=month===null?entry.annual:entry.pairs?.[month];
 return pair?.[0]!=null&&pair?.[1]!=null&&pair[0]!==0?100*pair[1]/pair[0]:null;
}
