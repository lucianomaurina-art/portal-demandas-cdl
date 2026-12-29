export const PENETRATION_SOURCES={'MAT-8':'MAT-7','MAT-13':'MAT-14','MAT-19':'MAT-20'};
export const REVENUE_SOURCES={'MAT-6':'MAT-3','MAT-12':'MAT-9','MAT-27':'MAT-25','MAT-41':'MAT-38','MAT-4':'MAT-3','MAT-10':'MAT-9','MAT-17':'MAT-16','MAT-22':'MAT-21','MAT-24':'MAT-23','MAT-26':'MAT-25','MAT-30':'MAT-29','MAT-33':'MAT-32','MAT-36':'MAT-35','MAT-39':'MAT-38'};
const arrears=new Set(['MAT-6','MAT-12','MAT-27','MAT-41']);
const finite=n=>typeof n==='number'&&Number.isFinite(n);
export function canonical(record,records,year){return Number(year)>=2027&&record.targetIndicator2027?records.find(r=>r.id===record.targetIndicator2027)||record:record}
export function calculationSpec(record,year){
 if(Number(year)<2027)return null;
 const id=record.id,numerator=PENETRATION_SOURCES[id],revenue=REVENUE_SOURCES[id];
 if(numerator)return{kind:'penetration',basis:'Associados distintos usuários do serviço ÷ associados ativos totais da CDL na mesma competência × 100.',fields:[{id:numerator,label:'Associados usuários do serviço',kind:'actual',unit:'quantidade',integer:true},{id:'MAT-2',label:'Associados ativos totais da CDL',kind:'actual',unit:'quantidade',integer:true}]};
 if(revenue){const isArrears=arrears.has(id);return{kind:isArrears?'arrears':'margin',basis:isArrears?'Valor em atraso informado para a competência ÷ faturamento realizado do serviço no mesmo mês × 100. Informar o saldo em atraso conforme o critério de fechamento adotado pela CDL.':'(Faturamento realizado do serviço − custos e despesas diretos do mesmo mês) ÷ faturamento realizado do serviço × 100.',fields:[{id:revenue,label:'Faturamento do serviço no mês',kind:'actual',unit:'R$'},{id,key:isArrears?'arrears':'directCosts',label:isArrears?'Valor em atraso na competência':'Custos e despesas diretos do mês',kind:'input',unit:'R$'}]}}
 return null;
}
export function fieldValue(field,records,year,month){const record=records.find(r=>r.id===field.id&&r.active!==false);return field.kind==='input'?record?.calculationInputs?.[year]?.[month]?.[field.key]??null:record?.years?.[year]?.[month]?.[1]??null}
export function actualFact(record,records,year,month){
 const source=canonical(record,records,year),spec=calculationSpec(source,year),stored=source.years?.[year]?.[month]?.[1]??null;
 if(!spec)return{actual:finite(stored)?stored:null,mode:'manual',spec:null,values:[]};
 const values=spec.fields.map(f=>fieldValue(f,records,year,month));
 const ownInputs=source.calculationInputs?.[year]?.[month];
 // Preserve earlier manual percentages until the user adopts the new components for that period.
 if(spec.kind!=='penetration'&&!ownInputs&&finite(stored))return{actual:stored,mode:'legacy',spec,values};
 const denominator=spec.kind==='penetration'?values[1]:values[0];
 if(values.some(v=>!finite(v))||denominator<=0)return{actual:null,mode:'missing',spec,values};
 const actual=spec.kind==='penetration'?100*values[0]/denominator:spec.kind==='arrears'?100*values[1]/denominator:100*(values[0]-values[1])/denominator;
 return{actual:Number.isFinite(actual)?actual:null,mode:'calculated',spec,values};
}
export function periodPairs(record,records,year){const source=canonical(record,records,year);return Array.from({length:12},(_,month)=>[source.years?.[year]?.[month]?.[0]??null,actualFact(source,records,year,month).actual])}
export function applyEntriesPreview(records,entries,year,month,focusId=null){
 if(!Array.isArray(entries)||entries.length>3||!Number.isInteger(Number(year))||!Number.isInteger(month)||month<0||month>11)throw new Error('Lançamento inválido.');
 const focus=records.find(r=>r.id===focusId),spec=focus?calculationSpec(canonical(focus,records,year),year):null;
 const allowed=focusId?new Set(spec?spec.fields.map(f=>f.id):[focusId]):null;
 const seen=new Set();
 return records.map(record=>{
  const matches=entries.filter(e=>e?.id===record.id);if(!matches.length)return record;
  if(matches.length>1||allowed&&!allowed.has(record.id))throw new Error('Origem não permitida para este indicador.');
  const entry=matches[0];seen.add(entry);
  let next={...record};
  if(Object.hasOwn(entry,'actual')){
   const v=entry.actual;if(v!==null&&(!finite(v)||Math.abs(v)>1e15))throw new Error('Realizado inválido.');
   const rows=Array.from({length:12},(_,i)=>[...(record.years?.[year]?.[i]||[null,null])]);rows[month][1]=v;next.years={...record.years,[year]:rows};
  }
  if(Object.hasOwn(entry,'inputs')){
   const keys=Object.keys(entry.inputs||{}),valid=spec?.fields.filter(f=>f.id===record.id&&f.kind==='input').map(f=>f.key)||['arrears','directCosts'];
   if(!keys.length||keys.some(k=>!valid.includes(k)||entry.inputs[k]!==null&&(!finite(entry.inputs[k])||entry.inputs[k]<0||entry.inputs[k]>1e15)))throw new Error('Componente de cálculo inválido.');
   next.calculationInputs={...record.calculationInputs,[year]:{...record.calculationInputs?.[year],[month]:{...record.calculationInputs?.[year]?.[month],...entry.inputs}}};
  }
  return next;
 }).map((r,i,all)=>{if(i===all.length-1&&seen.size!==entries.length)throw new Error('Indicador de origem indisponível.');return r});
}

export function annualMargin(record,records,year){
 const spec=calculationSpec(record,year);if(spec?.kind!=='margin'||!record.calculationInputs?.[year])return null;
 const completeMonths=Array.from({length:12},(_,month)=>spec.fields.map(f=>fieldValue(f,records,year,month))).filter(values=>values.every(finite));
 const revenue=completeMonths.reduce((sum,p)=>sum+p[0],0),costs=completeMonths.reduce((sum,p)=>sum+p[1],0);
 return {actual:revenue>0?100*(revenue-costs)/revenue:null,complete:completeMonths.length===12,count:completeMonths.length};
}
