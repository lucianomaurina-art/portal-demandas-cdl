import {applyEntriesPreview} from '../kpis/calculations.mjs';
// Scope only records already read using the caller's authenticated Supabase client.
export function scopeKpis(records,matrix,q){
 const focus=q.kpiFocus||'all';
 if(!['current','service','all'].includes(focus))throw new Error('Foco de KPI inválido.');
 let ids=null;
 if(focus==='current'){
  if(!q.indicatorId||!records.some(x=>x.id===q.indicatorId))throw new Error('Abra um indicador acessível para analisar a janela atual.');
  ids=new Set([q.indicatorId]);
 }
 if(focus==='service'){
  const matches=matrix.filter(x=>x.service===q.serviceCode);
  if(!q.serviceCode||!matches.length)throw new Error('Selecione um serviço válido no painel de KPIs.');
  ids=new Set(matches.map(x=>x.id));
 }
 let working=records;
 let preview=false;
 if(focus==='current'&&q.liveRows!=null){
  if(!Array.isArray(q.liveRows)||q.liveRows.length!==12||!q.liveRows.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>n===null||typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<=1e15)))throw new Error('Prévia mensal inválida. Corrija os campos antes de analisar.');
  working=records.map(x=>x.id===q.indicatorId?{...x,years:{...x.years,[q.year]:q.liveRows}}:x);preview=true;
 }
 if(focus==='current'&&q.liveEntries!=null){working=applyEntriesPreview(working,q.liveEntries,q.year,q.month,q.indicatorId);preview=true;}
 return {records:working,focused:working.filter(x=>(!ids||ids.has(x.id))&&x.years?.[String(q.year)]),preview,focus};
}
