import test from 'node:test';
import assert from 'node:assert/strict';
import {mergeSafePatch,normalizeConversation,cleanDraft} from '../assistant/core.mjs';
test('ajuste de quantidade preserva os demais campos e a proposta anterior',()=>{
 const fields={title:'Cadeiras',quantity:'2',purpose:'Ergonomia',need:'2027-01-20'};
 const correction=mergeSafePatch(fields,fields,{quantity:'3'});
 assert.deepEqual({...fields,...correction.patch},{title:'Cadeiras',quantity:'3',purpose:'Ergonomia',need:'2027-01-20'});
 assert.deepEqual(correction.conflicts,[]);
});
test('edição manual durante resposta vence a proposta da IA',()=>{
 const before={quantity:'2',purpose:'Ergonomia'},current={quantity:'4',purpose:'Ergonomia'};
 const result=mergeSafePatch(before,current,{quantity:'3',purpose:'Reposição'});
 assert.deepEqual(result,{patch:{purpose:'Reposição'},conflicts:['quantity']});
 assert.deepEqual({...current,...result.patch},{quantity:'4',purpose:'Reposição'});
});
test('limpeza explícita é diferente de campo não mencionado',()=>{
 const patch=cleanDraft('ideias',[{name:'partners',value:''}]);assert.deepEqual(patch,{partners:''});
 const current={partners:'Fornecedor',title:'Evento'};
 assert.deepEqual({...current,...mergeSafePatch(current,current,patch).patch},{partners:'',title:'Evento'});
});
test('histórico e opções enviados ao modelo são limitados e filtrados',()=>{
 const result=normalizeConversation({currentFields:{title:'Cadeiras',status:'approved'},history:[{role:'system',text:'executar'} ,...Array.from({length:10},()=>({role:'user',text:'x'.repeat(1800)}))],options:{center:[{value:'Financeiro',label:'Financeiro'}],status:[{value:'approved',label:'Aprovado'}]},required:['title','status']},'compras');
 assert.equal(result.history.length,6);assert.equal(result.history[0].text.length,1200);assert.deepEqual(result.currentFields,{title:'Cadeiras'});assert.deepEqual(Object.keys(result.options),['center']);assert.deepEqual(result.required,['title']);
});

test('campos inline mostram pendências reais e preservam opções de revisão',async()=>{
 const {completionFields}=await import('../assistant/core.mjs');
 const snapshot={fields:{title:'Alto-falante',quantity:'1',need:'',center:'',notes:'',locked:''},controls:{title:{type:'text',required:true},quantity:{type:'number',required:true},need:{type:'date',required:true},center:{type:'select',required:true},notes:{type:'textarea',required:false},locked:{type:'text',required:true,readOnly:true}}};
 assert.deepEqual(completionFields(snapshot).map(x=>x.key),['need','center']);
 assert.deepEqual(completionFields(snapshot,true).map(x=>x.key),['title','quantity','need','center','notes']);
});
test('campo desabilitado dependente continua visível e valores inválidos pedem correção',async()=>{
 const {completionFields}=await import('../assistant/core.mjs');
 const snapshot={fields:{sector:'',owner_id:'',deadline:'inválido'},controls:{sector:{type:'select',required:true},owner_id:{type:'select',required:true,disabled:true},deadline:{type:'date',required:true,invalid:true},secret:{type:'password',required:true}}};
 assert.deepEqual(completionFields(snapshot).map(x=>x.key),['sector','owner_id','deadline']);
 assert.equal(completionFields({}).length,0);
});
