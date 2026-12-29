import {MODULES,HELP,cleanDraft,mergeSafePatch} from './core.mjs?v=20261228-2';
const adapter=window.CDLAssistantAdapter;
if(adapter)mount();
function mount(){
 const host=document.createElement('div');host.id='cdl-assistant';document.body.append(host);const root=host.attachShadow({mode:'open'});
 const layout=document.createElement('style');layout.textContent='@media(min-width:1000px){body.cdl-assistant-sidecar{padding-right:470px!important}}@media(max-width:999px){body.cdl-assistant-sidecar{padding-bottom:62dvh!important}}';document.head.append(layout);
 root.innerHTML=`<style>
 :host{font-family:Inter,system-ui,Arial,sans-serif;color:#183653;font-size:14px}*{box-sizing:border-box}button,input,select,textarea{font:inherit}button{cursor:pointer;border:1px solid #cbd9e8;border-radius:9px;padding:10px 13px;background:#fff;color:#174e79}button:disabled{opacity:.55;cursor:wait}button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:3px solid #ffba48;outline-offset:2px}.launch{position:fixed;right:20px;bottom:18px;z-index:1900;background:#123e69;color:#fff;border:1px solid #366b97;border-radius:30px;padding:13px 18px;box-shadow:0 6px 26px #123e6940;font-weight:750}.panel{position:fixed;inset:10px 10px 10px auto;width:450px;z-index:2000;border:1px solid #d6e2ee;border-radius:15px;box-shadow:0 10px 45px #0c284a33;background:#f6f9fc;color:#183653;display:flex;flex-direction:column;overflow:hidden}.head{display:flex;align-items:center;justify-content:space-between;background:#123e69;color:#fff;padding:16px;gap:8px}.head strong{font-size:18px}.head small{display:block;color:#c5daeb;margin-top:4px}.head button{background:transparent;color:#fff;border-color:#7297b5;padding:7px 10px}.body{padding:15px;overflow:auto;flex:1}label{display:block;font-size:12px;font-weight:700;margin:10px 0 5px}input,select,textarea{display:block;width:100%;border:1px solid #cbd9e8;padding:9px;border-radius:8px;background:#fff;color:#183653;margin-top:5px}textarea{min-height:75px;resize:vertical}.row{display:flex;gap:9px}.row>*{flex:1;min-width:0}.primary{background:#195c91;color:#fff;border-color:#195c91}.hint{font-size:12px;color:#586f84;line-height:1.5}.status{font-size:13px;white-space:pre-wrap;color:#685124}.card{margin-top:12px;padding:13px;border:1px solid #dce6ef;border-radius:10px;background:#fff}.bubble{white-space:pre-wrap;line-height:1.5;padding:11px 13px;border-radius:11px;margin:10px 0;background:#fff;border:1px solid #dce6ef}.bubble.user{background:#e6f1fc;margin-left:30px}.bubble.assistant{margin-right:12px}.bubble small{display:block;font-size:11px;font-weight:700;color:#51728d;margin-bottom:4px}.sources a{color:#145b94}.sources details{border-top:1px solid #e2e9f0;padding:9px 0}.sources pre{white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.5 system-ui}.actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.date{font-size:11px;color:#677f94}.chips{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}.chips button{font-size:12px;padding:6px 8px}h3{font-size:14px;margin:0 0 8px}ul{padding-left:19px;line-height:1.6}.ready{color:#17735a}.summary dt{font-weight:700;margin-top:8px}.summary dd{margin:3px 0;white-space:pre-wrap}.composer{background:#f6f9fc;position:sticky;bottom:0;padding-top:6px}#progress{scroll-margin-top:10px}[hidden]{display:none!important}@media(max-width:999px){.panel{inset:auto 6px 6px 6px;width:auto;height:59dvh;min-height:300px}.head{padding:10px 14px}.body{padding:10px 14px}.head small{display:none}.launch{right:12px;bottom:12px}}@media(prefers-reduced-motion:no-preference){.bubble{animation:appear .18s ease-out}@keyframes appear{from{opacity:.4;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}}
 </style><button class="launch" aria-expanded="false" aria-controls="panel">✦ Assistente CDL</button><section id="panel" class="panel" aria-labelledby="title" role="region" hidden><div class="head"><div><strong id="title">Assistente CDL</strong><small>Converse e acompanhe os campos</small></div><button id="newTask" title="Limpar conversa e iniciar outra tarefa">Nova tarefa</button><button id="close" aria-label="Minimizar assistente">−</button></div><div class="body">
 <div class="row"><label>Módulo<select id="module">${Object.entries(MODULES).map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select></label><label>O que deseja fazer?<select id="mode"><option value="ajuda">Como usar</option><option value="consultar">Consultar e analisar</option><option value="criar">Criar ou preparar</option></select></label></div>
 <p class="hint" id="explanation">Tire dúvidas ou consulte registros conforme seu acesso.</p>
 <div class="row" id="period"><label>Exercício / ano do KPI<input id="year" type="number" min="2020" max="2100" value="2027"></label><label>Mês (OBZ e KPI)<select id="month"><option value="">Anual / mês atual do KPI</option>${['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'].map((x,i)=>`<option value="${i}">${x}</option>`).join('')}</select></label></div>
 <div id="target"></div><div class="chips"><button id="startExample">Como começar</button><button id="summaryExample">Resumo da situação</button></div>
 <section id="conversation" aria-label="Conversa com o assistente" aria-live="polite"></section><section id="result" hidden></section><section id="progress" hidden></section>
 <form id="ask" class="composer"><label>Seu pedido ou ajuste<textarea id="question" maxlength="2000" required placeholder="Ex.: preciso comprar duas cadeiras para o financeiro."></textarea></label><button class="primary" id="send">Enviar mensagem</button><p class="status" role="status" id="status"></p></form>
 </div></section>`;
 const $=id=>root.getElementById(id),launch=root.querySelector('.launch');
 const labels={owner_id:'Responsável',description:'Descrição',expected_result:'Resultado esperado',deadline:'Prazo',priority:'Prioridade',nucleus:'Núcleo',sector:'Setor',notes:'Observações',title:'Título',problem:'Problema ou oportunidade',beneficiaries:'Público beneficiado',expected_benefit:'Benefício esperado',origin:'Origem',theme:'Tema',similar_initiative:'Iniciativa semelhante',partners:'Parceiros',requester:'Solicitante',purpose:'Motivo da necessidade',justification:'Justificativa',alternative:'Alternativa',item_description:'Primeiro item ou serviço',quantity:'Quantidade',unit:'Unidade',need:'Data necessária',center:'Centro de custo',estimate:'Total estimado (R$)'};
 let busy=false,epoch=0,history=[],binding=null,actorId=null,opened=false,initialized=false,refreshTimer;
 const node=(tag,value,cls)=>{const el=document.createElement(tag);if(value!=null)el.textContent=value;if(cls)el.className=cls;return el};
 function visible(open){opened=open;$('panel').hidden=!open;launch.hidden=open;launch.setAttribute('aria-expanded',String(open));document.body.classList.toggle('cdl-assistant-sidecar',open)}
 function reset(message=''){epoch++;history=[];binding=null;actorId=null;for(const id of ['conversation','result','progress']){$(id).replaceChildren();if(id!=='conversation')$(id).hidden=true}$('status').textContent=message;}
 function context(){const c=adapter.context?.()||{};return{module:$('module').value,mode:$('mode').value,question:$('question').value.trim(),year:Number($('year').value),month:$('month').value===''?null:Number($('month').value),centerId:c.centerId||null,lineId:$('line')?.value||c.lineId||null};}
 function settings(){reset();const module=$('module').value,mode=$('mode').value;$('period').hidden=mode==='ajuda'||!['todos','obz','kpis'].includes(module);$('explanation').textContent=mode==='criar'?'Descreva o pedido. Os campos serão preenchidos ao lado, sem gravar. Você pode ajustar por mensagem ou editar o formulário.':'Tire dúvidas ou consulte registros conforme seu acesso.';$('target').replaceChildren();if(module==='obz'&&mode==='criar'){
  const list=adapter.context?.().lines||[],label=node('label','Rubrica para preparar análise'),sel=node('select');sel.id='line';sel.append(new Option('Selecione uma rubrica',''));for(const x of list)sel.append(new Option(x.description,x.id));sel.value=adapter.context?.().lineId||'';sel.onchange=()=>reset();label.append(sel);$('target').append(label,node('p','A assistência no OBZ altera somente justificativa e alternativa.','hint'));
 }}
 function bubble(role,text){const el=node('div',null,'bubble '+role);el.append(node('small',role==='user'?'Você':'Assistente CDL'),node('span',text));$('conversation').append(el);el.scrollIntoView?.({block:'nearest',behavior:'smooth'});}
 function setBusy(value){busy=value;for(const id of ['send','module','mode','year','month','newTask'])$(id).disabled=value;if($('line'))$('line').disabled=value;}
 launch.onclick=()=>{if(!initialized){$('module').value=adapter.context?.().module||'todos';settings();initialized=true}visible(true);$('question').focus();if(binding)refreshProgress();};
 $('close').onclick=()=>{visible(false);launch.focus()};$('newTask').onclick=()=>{reset('Nova conversa. Os campos do formulário foram mantidos.');$('question').value='';$('question').focus();};
 for(const id of ['module','mode','year','month'])$(id).onchange=settings;
 $('startExample').onclick=()=>{$('question').value='Como usar este módulo?';$('question').focus()};$('summaryExample').onclick=()=>{$('mode').value='consultar';settings();$('question').value='Resuma a situação atual e aponte o que merece atenção.';$('question').focus()};
 $('ask').onsubmit=async event=>{
  event.preventDefault();if(busy)return;const q=context();if(q.question.length<3){$('status').textContent='Descreva o pedido com pelo menos 3 caracteres.';return}
  const token=epoch,priorHistory=history.slice(-6);let before=null;
  setBusy(true);$('status').textContent='';
  try{
   const auth=await adapter.auth();
   if(q.mode==='ajuda'){
    let available=false;if(auth?.userId){const status=await adapter.db().functions.invoke('portal-assistant',{body:{operation:'status'}});available=Boolean(status.data?.available)}
    if(!available){bubble('user',q.question);bubble('assistant',HELP[q.module]);history.push({role:'user',text:q.question},{role:'assistant',text:HELP[q.module]});$('question').value='';return}
   }
   if(!auth?.userId)throw new Error('Entre com um usuário interno ativo para usar esta função.');actorId=auth.userId;
   if(q.mode==='criar'){
    if(!adapter.begin)throw new Error('Atualize a página para carregar a assistência contínua.');
    if(!binding){before=await adapter.begin(q.module,q);binding={module:q.module,formToken:before.token,centerId:q.centerId,lineId:q.lineId,userId:actorId};}
    else {before=await adapter.snapshot(q.module);if(binding.module!==q.module||before.token!==binding.formToken||binding.userId!==actorId)throw new Error('O formulário ou a sessão mudou. Clique em Nova tarefa antes de continuar.');}
    if(!before.token)throw new Error('Não foi possível abrir o formulário. Atualize a página e tente novamente.');
   }
   const payload={...q,history:priorHistory,...(before?{currentFields:before.fields,options:before.options,required:before.required}:{} )};
   bubble('user',q.question);$('question').value='';$('status').textContent=q.mode==='criar'?'Preparando os campos e verificando o que falta…':'Consultando os registros autorizados…';
   const {data,error}=await adapter.db().functions.invoke('portal-assistant',{body:payload});
   if(error){let message='Não foi possível consultar o assistente.';try{message=(await error.context.json()).error||message}catch{}throw new Error(message)}
   if(epoch!==token||(await adapter.auth())?.userId!==actorId)return;if(data.error)throw new Error(data.error);
   history.push({role:'user',text:q.question},{role:'assistant',text:String(data.answer).slice(0,1200)});history=history.slice(-6);
   bubble('assistant',data.answer);$('status').textContent=data.available===false?'Ative a chave e os créditos da OpenAI para preencher por mensagem.':'';renderEvidence(data);
   if(q.mode==='criar'&&data.available!==false&&data.draft){
    const now=await adapter.snapshot(q.module);if(now.token!==binding.formToken)throw new Error('O formulário mudou durante a resposta. A proposta não foi aplicada. Inicie uma nova tarefa.');
    const proposed=cleanDraft(q.module,Object.entries(data.draft).map(([name,value])=>({name,value}))),safe=mergeSafePatch(before.fields,now.fields,proposed);
    const applied=await adapter.applyDraft(q.module,safe.patch,{...binding,runId:data.runId});
    const notices=[];if(applied?.changed?.length)notices.push('Preenchido no formulário: '+applied.changed.map(k=>labels[k]||k).join(', ')+'.');
    if(safe.conflicts.length)notices.push('Mantive suas alterações manuais em: '+safe.conflicts.map(k=>labels[k]||k).join(', ')+'.');
    if(applied?.rejected?.length)notices.push('Confira os campos que não puderam ser preenchidos: '+applied.rejected.map(k=>labels[k]||k).join(', ')+'.');
    if(notices.length)bubble('assistant',notices.join('\n'));
    if(data.runId){const audit=await adapter.db().from('portal_assistant_runs').update({opened_in_form_at:new Date().toISOString()}).eq('id',data.runId);if(audit.error)$('status').textContent='Campos preparados. O registro da abertura no formulário não foi confirmado.';}
    await refreshProgress();
   }
  }catch(error){if(epoch===token){$('status').textContent=error.message;if(!$('question').value)$('question').value=q.question;}}
  finally{setBusy(false);}
 };
 function renderEvidence(data){
  const result=$('result');result.replaceChildren();result.hidden=false;
  if(data.missing?.length){const b=node('details',null,'card');b.append(node('summary','Pontos a esclarecer'));for(const x of data.missing)b.append(node('p',x,'hint'));result.append(b)}
  for(const w of data.scope?.warnings||[])result.append(node('p',w,'status'));
  if(data.sources?.length){const b=node('details',null,'card sources');b.append(node('summary','Fontes e dados consultados'));for(const s of data.sources){const d=node('details');d.append(node('summary',s.title));try{const u=new URL(s.url);if(u.origin==='https://lucianomaurina-art.github.io'){const a=node('a','Abrir módulo');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';d.append(a)}}catch{}d.append(node('pre',JSON.stringify(s.data||Object.fromEntries(Object.entries(s).filter(([key])=>!['id','module','title','url'].includes(key))),null,2)));b.append(d)}result.append(b)}
  if(data.scope?.timestamp)result.append(node('p','Consulta em '+new Date(data.scope.timestamp).toLocaleString('pt-BR')+'. Dados conforme seu acesso.','date'));
 }
 async function refreshProgress(){
  if(!binding)return;const captured=binding,s=await adapter.snapshot(binding.module);if(binding!==captured)return;
  const progress=$('progress');progress.hidden=false;progress.replaceChildren();const card=node('div',null,'card');progress.append(card);
  if(s.token!==binding.formToken){card.append(node('p','O formulário mudou. Inicie uma nova tarefa para continuar.','status'));return}
  const missing=[...new Set((s.missing||[]).map(x=>x.label))];card.append(node('h3',missing.length?'Falta conferir no formulário':'Campos obrigatórios preenchidos'));
  if(missing.length){const ul=node('ul');for(const name of missing.slice(0,10))ul.append(node('li',name));card.append(ul,node('p','Você pode responder por mensagem ou preencher diretamente.','hint'));}else card.append(node('p','Confira o conteúdo antes do envio. O assistente não grava nem aprova automaticamente.','hint ready'));
  const details=node('details',null,'summary');details.append(node('summary','Ver resumo dos campos'));const dl=node('dl');for(const [key,value]of Object.entries(s.fields||{})){if(!value)continue;const option=s.options?.[key]?.find(x=>x.value===value);dl.append(node('dt',labels[key]||key),node('dd',option?.label||value))}details.append(dl);card.append(details);
  const review=node('button',missing.length?'Conferir campos pendentes':'Conferir e finalizar no formulário','primary');review.type='button';review.onclick=async()=>{try{if(window.innerWidth<1000)visible(false);await adapter.focusReview(binding.module)}catch(e){$('status').textContent=e.message}};const actions=node('div',null,'actions');actions.append(review);card.append(actions);
 }
 window.addEventListener('cdl-assistant-form-change',()=>{clearTimeout(refreshTimer);if(opened&&binding&&!busy)refreshTimer=setTimeout(()=>refreshProgress().catch(()=>{}),150)});
 window.addEventListener('cdl-assistant-saved',event=>{if(binding?.module!==event.detail?.module)return;reset('O formulário foi finalizado pelo módulo. Para outro pedido, clique em Nova tarefa.');$('question').value='';});
 adapter.db()?.auth.onAuthStateChange(event=>{if(['SIGNED_OUT','USER_DELETED'].includes(event)){reset();$('question').value='';visible(false)}});
 settings();
}
