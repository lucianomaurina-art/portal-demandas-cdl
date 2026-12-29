/** @type {Record<string,string>} */
export const MODULES={demandas:'Demandas',ideias:'Banco de ideias',compras:'Compras',obz:'Orçamento base zero',kpis:'KPIs',todos:'Todos os módulos'};
/** @type {Record<string,string>} */
export const HELP={
 demandas:'Para registrar: abra Nova demanda, informe solicitante, núcleo, setor, responsável ativo, descrição, resultado esperado, prazo e prioridade. Revise e clique em Enviar. Acompanhe em Plano de ação, pela tabela ou pelo kanban. A criação assistida apenas preenche o formulário; o envio depende da sua revisão.',
 ideias:'Em Nova ideia, descreva o problema, a proposta, o público beneficiado e o benefício esperado. Informe origem e tema. Depois de enviar, acompanhe no Banco de ideias. Avaliações e conversão em projeto seguem o fluxo de gestão existente.',
 compras:'Abra Compras e Serviços e clique em Nova solicitação. Informe título, solicitante, motivo, tipo de aquisição e os itens, com quantidade, unidade, data necessária e centro. Revise valores estimados e vínculos orçamentários disponíveis e clique em Registrar solicitação. Acompanhe cotação, análise, aprovação, ordem e recebimento no quadro. A IA preenche uma proposta no formulário; o registro depende da sua revisão. Ela não aprova compras nem garante disponibilidade de saldo.',
 obz:'Em Pacotes de decisão, selecione o centro de custo e abra uma rubrica. Revise descrição, justificativa, alternativa e os 12 meses. Salve a análise e depois tramite o pacote conforme suas permissões. O assistente prepara justificativas e alternativas para a rubrica selecionada. Valores e regras de cálculo continuam sendo revisados no editor do orçamento.',
 kpis:'Abra um indicador para consultar descrição, base de cálculo, metas e realizados. No Painel mensal, use Analisar desvio para comparar meta e realizado na mesma competência. Revise as ações sugeridas e crie uma demanda vinculada com responsável e prazo quando necessário.',
 todos:'Escolha um módulo para ver o passo a passo ou consultar dados. Para criar, selecione Demandas, Ideias ou Compras. Para preparar uma análise do orçamento, abra o OBZ e selecione uma rubrica. Nos KPIs, a criação de ações acontece em Analisar desvio.'
};
/** @type {Record<string,Record<string,number>>} */
export const DRAFT_FIELDS={
 demandas:{owner_id:36,description:1500,expected_result:800,deadline:10,priority:20,nucleus:100,sector:100,notes:650},
 ideias:{title:140,problem:1200,description:1800,beneficiaries:300,expected_benefit:500,origin:100,theme:100,similar_initiative:700,partners:700},
 compras:{title:120,requester:120,purpose:600,item_description:180,quantity:30,unit:30,need:10,center:100,estimate:40},
 obz:{justification:6000,alternative:6000}
};
export function cleanDraft(module,fields){
 const allowed=Object.hasOwn(DRAFT_FIELDS,module)?DRAFT_FIELDS[module]:null;if(!allowed)throw new Error('Selecione um módulo com formulário assistido.');
 /** @type {Record<string,string>} */
 const out={};for(const item of fields||[]){if(!item||!Object.hasOwn(allowed,item.name))continue;const value=String(item.value??'').trim().slice(0,allowed[item.name]);out[item.name]=value;}
 if(out.deadline&&!/^\d{4}-\d{2}-\d{2}$/.test(out.deadline))delete out.deadline;
 if(out.priority&&!['Urgente','Alta','Média','Baixa'].includes(out.priority))delete out.priority;
 if(out.need&&!/^\d{4}-\d{2}-\d{2}$/.test(out.need))delete out.need;
 for(const key of ['quantity','estimate'])if(out[key]&&(!Number.isFinite(Number(out[key]))||Number(out[key])<=0))delete out[key];
 return out;
}
export function normalizeQuery(input){
 const module=String(input.module||'todos'),mode=String(input.mode||'consultar');
 if(!Object.hasOwn(MODULES,module)||!['ajuda','consultar','criar'].includes(mode))throw new Error('Modo ou módulo inválido.');
 const question=String(input.question||'').trim();if(question.length<3||question.length>2000)throw new Error('Escreva de 3 a 2.000 caracteres.');
 const year=Number(input.year),month=input.month==null||input.month===''?null:Number(input.month);
 if(!Number.isInteger(year)||year<2020||year>2100||month!==null&&(!Number.isInteger(month)||month<0||month>11))throw new Error('Competência inválida.');
 if(input.kpiFocus!=null&&!['current','service','all'].includes(input.kpiFocus))throw new Error('Foco de KPI inválido.');
 return {module,mode,question,year,month,...(input.kpiFocus?{kpiFocus:input.kpiFocus,indicatorId:typeof input.indicatorId==='string'?input.indicatorId.slice(0,80):null,serviceCode:typeof input.serviceCode==='string'?input.serviceCode.slice(0,80):null,liveRows:input.liveRows??null}:{}),centerId:typeof input.centerId==='string'?input.centerId.slice(0,80):null,lineId:typeof input.lineId==='string'?input.lineId.slice(0,80):null};
}
/** @param {Array<number|string|null|undefined>} values @param {number|null} month */
export function sumMonths(values,month=null){return (month===null?(values||[]):[(values||[])[month]]).reduce((n,v)=>n+(Number.isFinite(Number(v))?Number(v):0),0);}
export function selectSources(sources,question,limit=24){
 const words=question.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').split(/\W+/).filter(w=>w.length>2&&!['que','para','dos','das','uma','com','quais','como','sao','tem'].includes(w));
 return sources.map((s,i)=>{const text=JSON.stringify(s).toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'');return{s,i,score:words.reduce((n,w)=>n+(text.includes(w)?1:0),0)}}).sort((a,b)=>b.score-a.score||a.i-b.i).slice(0,limit).map(x=>x.s);
}

// A correction changes only explicitly returned fields. Concurrent manual edits win.
export function mergeSafePatch(before,current,patch){
 const safe={},conflicts=[];
 for(const [key,value]of Object.entries(patch||{})){
  if(String(current?.[key]??'')!==String(before?.[key]??'')&&String(current?.[key]??'')!==String(value)){conflicts.push(key);continue}
  safe[key]=value;
 }
 return{patch:safe,conflicts};
}
export function normalizeConversation(input,module){
 const currentFields=cleanDraft(module,Object.entries(input.currentFields||{}).slice(0,40).map(([name,value])=>({name,value})));
 const history=(Array.isArray(input.history)?input.history:[]).filter(x=>x&&['user','assistant'].includes(x.role)).slice(-6).map(x=>({role:x.role,text:String(x.text||'').slice(0,1200)}));
 const options={};for(const [key,items]of Object.entries(input.options||{}).slice(0,30)){
  if(!Object.hasOwn(DRAFT_FIELDS[module],key)||!Array.isArray(items))continue;
  options[key]=items.slice(0,80).map(x=>({value:String(x.value||'').slice(0,150),label:String(x.label||'').slice(0,150)}));
 }
 return{currentFields,history,options,required:(Array.isArray(input.required)?input.required:[]).filter(k=>Object.hasOwn(DRAFT_FIELDS[module],k))};
}

// Inline completion follows the real form's controls, not fields guessed from AI prose.
export function completionFields(snapshot,showAll=false){
 return Object.entries(snapshot.controls||{}).filter(([key,control])=>
  !control.readOnly&&['text','textarea','select','date','number','email','tel','url'].includes(control.type)&&
  (showAll||control.invalid||(control.required&&!String(snapshot.fields?.[key]??'').trim()))
 ).map(([key,control])=>({key,...control}));
}
