import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {KNOWLEDGE,KNOWLEDGE_VERSION,knowledgeFor,formatHelp,isUsageQuestion,manualSources} from '../assistant/knowledge.mjs';
const ui=readFileSync(new URL('../kpis/index.html',import.meta.url),'utf8');
test('lançamento usa rótulos reais e exige confirmação da série',()=>{
 const a=knowledgeFor('kpis','Como lançar o dado realizado do indicador?')[0],answer=formatHelp([a]);assert.equal(a.id,'kpis-lancar');
 for(const label of ['Lançamentos','Séries e lançamento','Realizado','Salvar série','Salvar e próximo indicador','Série salva.']){assert.ok(answer.includes(label));assert.ok(ui.includes(label),'rótulo mudou na tela: '+label)}
 assert.match(answer,/Zero é um resultado válido/);assert.match(answer,/não salva o resultado/);
});
test('procedimentos distinguem responsável, bloqueio, fórmula e API',()=>{
 for(const [q,id]of [['Como atribuir o coordenador responsável?','kpis-responsavel'],['O campo está bloqueado e desabilitado','kpis-bloqueio'],['O percentual é calculado por fórmula?','kpis-calculados'],['Como lançar por API?','kpis-api']])assert.equal(knowledgeFor('kpis',q)[0].id,id);
 assert.equal(knowledgeFor('todos','Como preencher o KPI realizado?')[0].id,'kpis-lancar');
 assert.notEqual(knowledgeFor('kpis','Como preencher um KPI?')[0].id,'kpis-api');
});
test('módulos não misturam procedimentos e artigos possuem versão e origem',()=>{
 assert.equal(new Set(KNOWLEDGE.map(a=>a.id)).size,KNOWLEDGE.length);
 for(const a of KNOWLEDGE){assert.equal(a.version,KNOWLEDGE_VERSION);assert.ok(a.implementation.length);assert.ok(a.steps.length);assert.ok(a.url.includes('manual.html#'+a.id))}
 assert.ok(knowledgeFor('compras','Como preencher?').every(a=>a.module==='compras'));
 assert.equal(manualSources(knowledgeFor('kpis','lancar'))[0].data.version,KNOWLEDGE_VERSION);
});
test('intenção operacional não sequestra uma análise financeira',()=>{
 assert.equal(isUsageQuestion('Como lançar o realizado?'),true);assert.equal(isUsageQuestion('Onde salvar o indicador?'),true);assert.equal(isUsageQuestion('Como está a margem deste mês?'),false);assert.equal(isUsageQuestion('Como reduzir o custo do serviço?'),false);
});
test('contexto de consulta orienta sem afirmar que salvou',()=>{
 const answer=formatHelp(knowledgeFor('kpis','lancar'),{name:'SPC margem',year:2027,month:0,canEdit:false});assert.match(answer,/SPC margem · 1\/2027/);assert.match(answer,/acesso atual é de consulta/);
 assert.ok(ui.includes('const penetrationSources'));for(const id of ['MAT-8','MAT-13','MAT-19'])assert.ok(ui.includes("'"+id+"'"));
});

test('tema não documentado não recebe um procedimento inventado ou de outro assunto',()=>{assert.deepEqual(knowledgeFor('kpis','Como emitir uma nota fiscal?'),[]);assert.match(formatHelp([]),/Não encontrei um procedimento revisado/)});
