window.CDLAssistantAdapter={
 db:()=>db,
 auth:async()=>{const {data}=await db.auth.getUser();return data.user&&profile?.active?{userId:data.user.id}:null},
 context:()=>{const route=location.hash.slice(2);return{module:({'nova':'demandas',plano:'demandas',dashboard:'demandas','nova-ideia':'ideias',ideias:'ideias',compras:'compras','compras-triagem':'compras',kpis:'kpis'})[route]||'todos'}},
 applyDraft:async(module,fields,context)=>{
  const put=(form,values)=>{for(const [key,value]of Object.entries(values)){const el=form.elements[key];if(!el||el.readOnly||el.disabled)continue;if(el.tagName==='SELECT'&&![...el.options].some(x=>x.value===value))continue;el.value=el.maxLength>0?String(value).slice(0,el.maxLength):value;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}};
  if(module==='compras'){
   if(location.hash!=='#/compras-triagem'){
    location.hash='#/compras';route();const frame=$('#purchasePrototypeFrame');
    if(!frame.contentWindow?.prepareAssistantPurchase)await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{frame.removeEventListener('load',loaded);reject(new Error('Aguarde a área de compras carregar e tente novamente.'))},12000);function loaded(){clearTimeout(timer);resolve()}frame.addEventListener('load',loaded,{once:true})});
    if(!frame.contentWindow?.prepareAssistantPurchase)throw new Error('A área de compras ainda está carregando. Tente novamente.');
    await frame.contentWindow.purchasingReady;frame.contentWindow.prepareAssistantPurchase(fields,context);return;
   }
   if($('#purchaseDraftDialog').open)throw new Error('Feche ou conclua o rascunho de compra aberto antes de carregar outra proposta.');
   openPurchaseDraft(null);put(purchaseDraftForm,fields);return;
  }
  if(!['demandas','ideias'].includes(module))throw new Error('Para o orçamento, abra o OBZ e selecione uma rubrica. Para KPIs, use Analisar desvio.');
  const form=$(module==='demandas'?'#demandForm':'#ideaForm');
  if([...form.elements].some(x=>x.tagName==='TEXTAREA'&&x.value.trim())&&!confirm('Há texto no formulário. Substituir pelos campos da proposta?'))throw new Error('Proposta mantida sem substituir o formulário.');
  form.reset();
  if(module==='demandas'){
   renderPublicAssignmentUsers();put(form,{requester:profile.name||'',email:session.user.email||'',priority:'Média',...fields,notes:[fields.notes,context.runId?'Preparação assistida por IA · '+context.runId:''].filter(Boolean).join('\n')});
  }else put(form,{author:profile.name||'',email:session.user.email||'',...fields,references:context.runId?'Preparação assistida por IA · '+context.runId:''});
  location.hash=module==='demandas'?'#/nova':'#/nova-ideia';form.scrollIntoView({behavior:'smooth',block:'start'});
 }
};
