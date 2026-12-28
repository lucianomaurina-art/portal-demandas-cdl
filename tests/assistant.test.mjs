import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanDraft,normalizeQuery,sumMonths,selectSources,HELP} from '../assistant/core.mjs';
test('propostas descartam campos de execução, aprovação e responsáveis não autorizados',()=>{
 assert.deepEqual(cleanDraft('compras',[{name:'title',value:'Impressora'},{name:'status',value:'approved'},{name:'created_by',value:'outro'},{name:'constructor',value:'outro'}]),{title:'Impressora'});
 assert.deepEqual(cleanDraft('obz',[{name:'months',value:'100'},{name:'justification',value:' Reduzir retrabalho '},{name:'manager_id',value:'x'}]),{justification:'Reduzir retrabalho'});
 assert.throws(()=>cleanDraft('todos',[]));
});
test('campos respeitam limites e datas relativas não viram prazos inventados',()=>{
 const out=cleanDraft('demandas',[{name:'description',value:'a'.repeat(1700)},{name:'deadline',value:'sexta-feira'},{name:'priority',value:'Crítica'}]);
 assert.equal(out.description.length,1500);assert.equal(out.deadline,undefined);assert.equal(out.priority,undefined);
});
test('consultas validam módulo, competência e extensão',()=>{
 const q={question:'Resumo do orçamento',module:'obz',mode:'consultar',year:2027,month:0};assert.equal(normalizeQuery(q).month,0);
 for(const change of [{module:'profiles'},{module:'constructor'},{mode:'execute_sql'},{year:0},{month:12},{question:'x'.repeat(2001)}])assert.throws(()=>normalizeQuery({...q,...change}));
 assert.equal(normalizeQuery({...q,month:''}).month,null);
});
test('totais financeiros preservam mês zero e valores negativos',()=>{
 assert.equal(sumMonths([100,-20,null]),80);assert.equal(sumMonths([100,-20],0),100);assert.equal(sumMonths([100,-20],1),-20);assert.equal(sumMonths([],0),0);
});
test('busca prioriza fontes relevantes sem ultrapassar a janela',()=>{
 const rows=[{id:'a',title:'Marketing'},{id:'b',title:'Certificação Digital'},{id:'c',title:'Outros'}];assert.equal(selectSources(rows,'certificacao digital',1)[0].id,'b');assert.equal(selectSources(rows,'resumo',2).length,2);
 assert.match(HELP.obz,/12 meses/);
});
