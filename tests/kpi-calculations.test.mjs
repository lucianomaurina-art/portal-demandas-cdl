import test from 'node:test';
import assert from 'node:assert/strict';
import {actualFact,periodPairs,applyEntriesPreview,annualMargin} from '../kpis/calculations.mjs';
import {analyzeDeviation} from '../kpis/recommendation-engine.mjs';
const k=(id,actual,extra={})=>({id,name:id,active:true,years:{2027:Array.from({length:12},(_,i)=>[30,i===0?actual:null])},...extra});
test('participação usa usuários e carteira do mesmo mês, sem copiar resultados',()=>{
 const p=k('MAT-8',null),users=k('MAT-7',900),total=k('MAT-2',1500),all=[p,users,total];
 assert.equal(actualFact(p,all,2027,0).actual,60);assert.equal(actualFact(p,all,2027,1).actual,null);
 total.years[2027][0][1]=1800;assert.equal(periodPairs(p,all,2027)[0][1],50);assert.equal(p.years[2027][0][1],null);
});
test('inadimplência calcula valor atrasado sobre faturamento e inclui zero',()=>{
 const p=k('MAT-12',null,{pol:'down',calculationInputs:{2027:{0:{arrears:200}}}}),revenue=k('MAT-9',10000),all=[p,revenue];
 assert.equal(actualFact(p,all,2027,0).actual,2);assert.equal(analyzeDeviation(p,all,2027,0).actual,2);
 p.calculationInputs[2027][0].arrears=0;assert.equal(actualFact(p,all,2027,0).actual,0);
 revenue.years[2027][0][1]=0;assert.equal(actualFact(p,all,2027,0).actual,null);
 revenue.years[2027][0][1]=null;assert.equal(actualFact(p,all,2027,0).actual,null);
});
test('margem reutiliza receita do serviço e custos diretos informados',()=>{
 const p=k('MAT-10',null,{calculationInputs:{2027:{0:{directCosts:7000}}}}),r=k('MAT-9',10000);assert.equal(actualFact(p,[p,r],2027,0).actual,30);
 p.calculationInputs[2027][0].directCosts=12000;assert.equal(actualFact(p,[p,r],2027,0).actual,-20);
});
test('histórico percentual manual é preservado até cadastrar componentes; limpar não recupera percentual antigo',()=>{
 const p=k('MAT-12',1.5),r=k('MAT-9',10000);assert.equal(actualFact(p,[p,r],2027,0).mode,'legacy');
 p.calculationInputs={2027:{0:{arrears:null}}};assert.equal(actualFact(p,[p,r],2027,0).actual,null);
});
test('prévia não muda metas nem grava dados; valida origens e componentes',()=>{
 const p=k('MAT-12',null),r=k('MAT-9',10000),all=[p,r],preview=applyEntriesPreview(all,[{id:'MAT-12',inputs:{arrears:300}},{id:'MAT-9',actual:20000}],2027,0,'MAT-12');
 assert.equal(actualFact(preview[0],preview,2027,0).actual,1.5);assert.equal(r.years[2027][0][1],10000);assert.equal(preview[0].years[2027][0][0],30);
 assert.throws(()=>applyEntriesPreview(all,[{id:'other',actual:1}],2027,0,'MAT-12'));
 assert.throws(()=>applyEntriesPreview(all,[{id:'MAT-12',inputs:{arrears:-1}}],2027,0,'MAT-12'));
});
test('mudança de bases invalida recomendação, mesmo com o mesmo percentual',()=>{
 const p=k('MAT-12',null,{calculationInputs:{2027:{0:{arrears:200}}}}),r=k('MAT-9',10000),all=[p,r],old=analyzeDeviation(p,all,2027,0);p.calculationInputs[2027][0].arrears=400;r.years[2027][0][1]=20000;
 const fresh=analyzeDeviation(p,all,2027,0);assert.equal(old.actual,fresh.actual);assert.notEqual(old.fingerprint,fresh.fingerprint);
});

test('margem anual pondera faturamento, não faz média simples de percentuais',()=>{const p=k('MAT-10',null,{calculationInputs:{2027:{0:{directCosts:50},1:{directCosts:900}}}}),r=k('MAT-9',100);r.years[2027][1][1]=1000;const annual=annualMargin(p,[p,r],2027);assert.equal(annual.count,2);assert.equal(annual.complete,false);assert.equal(annual.actual,100*150/1100)});
