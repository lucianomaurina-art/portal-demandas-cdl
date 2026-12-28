import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeDeviation,recommendActions} from '../kpis/recommendation-engine.mjs';
const indicator=(target,actual,pol='up')=>({id:'test',name:'Receita',pol,tol:10,years:{2027:[[target,actual]]}});
test('identifica o sentido desfavorável para cada polaridade',()=>{
 assert.equal(analyzeDeviation(indicator(100,80),[],2027,0).state,'off_target');
 assert.equal(analyzeDeviation(indicator(3,4,'down'),[],2027,0).state,'off_target');
 assert.equal(analyzeDeviation(indicator(3,2,'down'),[],2027,0).state,'on_target');
 assert.equal(analyzeDeviation(indicator(100,95),[],2027,0).state,'within_tolerance');
});
test('zero é realizado válido e não gera divisão por zero',()=>{
 assert.equal(analyzeDeviation(indicator(0,1,'down'),[],2027,0).state,'off_target');
 assert.equal(analyzeDeviation(indicator(0,0,'down'),[],2027,0).state,'on_target');
 assert.equal(analyzeDeviation(indicator(100,0),[],2027,0).gap,100);
 assert.equal(analyzeDeviation(indicator(-100,-120),[],2027,0).state,'off_target');
});
test('ausência de dado ou meta não produz recomendações de desempenho',()=>{
 for(const [goal,actual,state] of [[100,null,'missing_actual'],[null,80,'missing_target']]){
  const k=indicator(goal,actual),f=analyzeDeviation(k,[],2027,0);
  assert.equal(f.state,state);assert.equal(recommendActions(k,f).length,0);
 }
});
test('metas acumuladas usam a mesma competência e mudanças invalidam a análise',()=>{
 const k=indicator(100,80);const first=analyzeDeviation(k,[],2027,0);
 const actions=recommendActions(k,first);assert.equal(actions.length,3);
 assert(actions.every(a=>a.fingerprint===first.fingerprint&&a.source==='rules'));
 k.years[2027][0][1]=90;
 assert.notEqual(analyzeDeviation(k,[],2027,0).fingerprint,first.fingerprint);
});
test('penetração calculada usa usuários e carteira da mesma competência',()=>{
 const k={...indicator(50,null),id:'MAT-13'};
 const users={...indicator(null,30),id:'MAT-14'};
 const total={...indicator(null,100),id:'MAT-2'};
 const f=analyzeDeviation(k,[k,users,total],2027,0);
 assert.equal(f.actual,30);assert.equal(f.gap,20);assert.equal(f.state,'off_target');
});
