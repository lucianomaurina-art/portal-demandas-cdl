import test from 'node:test';
import assert from 'node:assert/strict';
import {scopeKpis} from '../assistant/kpi-scope.mjs';
const rows=Array.from({length:12},()=>[30,null]);
const records=[{id:'a',years:{2027:rows}},{id:'b',years:{2027:rows}},{id:'c',years:{2027:rows}}];
const matrix=[{id:'a',service:'SPC'},{id:'b',service:'SPC'},{id:'c',service:'CD'}];
test('foco atual não inclui outros indicadores e rejeita ID não autorizado',()=>{
 assert.deepEqual(scopeKpis(records,matrix,{kpiFocus:'current',indicatorId:'a',year:2027}).focused.map(x=>x.id),['a']);
 assert.throws(()=>scopeKpis(records,matrix,{kpiFocus:'current',indicatorId:'unknown',year:2027}),/acessível/);
});
test('serviço filtra pelo catálogo e visão geral mantém todos',()=>{
 assert.deepEqual(scopeKpis(records,matrix,{kpiFocus:'service',serviceCode:'SPC',year:2027}).focused.map(x=>x.id),['a','b']);
 assert.equal(scopeKpis(records,matrix,{year:2027}).focused.length,3);
 assert.throws(()=>scopeKpis(records,matrix,{kpiFocus:'service',serviceCode:'fake',year:2027}),/válido/);
});
test('prévia numérica é isolada e não modifica registros salvos',()=>{
 const live=rows.map(p=>[...p]);live[0][1]=25;
 const scope=scopeKpis(records,matrix,{kpiFocus:'current',indicatorId:'a',year:2027,liveRows:live});
 assert.equal(scope.preview,true);assert.equal(scope.focused[0].years[2027][0][1],25);assert.equal(records[0].years[2027][0][1],null);
 assert.throws(()=>scopeKpis(records,matrix,{kpiFocus:'current',indicatorId:'a',year:2027,liveRows:[[30,'text']]}),/inválida/);
});

test('prévia de componentes fica restrita às origens do indicador atual',()=>{const monthly=Array.from({length:12},()=>[1.5,null]),p={id:'MAT-12',years:{2027:monthly}},r={id:'MAT-9',years:{2027:Array.from({length:12},()=>[null,10000])}};const scope=scopeKpis([p,r],[],{kpiFocus:'current',indicatorId:'MAT-12',year:2027,month:0,liveEntries:[{id:'MAT-12',inputs:{arrears:200}}]});assert.equal(scope.preview,true);assert.equal(scope.focused.length,1);assert.equal(scope.records[0].calculationInputs[2027][0].arrears,200);assert.equal(p.calculationInputs,undefined);assert.throws(()=>scopeKpis([p,r],[],{kpiFocus:'current',indicatorId:'MAT-12',year:2027,month:0,liveEntries:[{id:'outside',actual:1}]}))});
