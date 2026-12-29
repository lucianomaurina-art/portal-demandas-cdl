const assistantMappings={
 demandas:{requester:'[name=requester]',email:'[name=email]',nucleus:'[name=nucleus]',sector:'[name=sector]',owner_id:'[name=owner_id]',description:'[name=description]',expected_result:'[name=expected_result]',deadline:'[name=deadline]',priority:'[name=priority]',notes:'[name=notes]'},
 ideias:{author:'[name=author]',email:'[name=email]',origin:'[name=origin]',theme:'[name=theme]',title:'[name=title]',problem:'[name=problem]',description:'[name=description]',beneficiaries:'[name=beneficiaries]',expected_benefit:'[name=expected_benefit]',similar_initiative:'[name=similar_initiative]',partners:'[name=partners]'}
};
async function assistantPurchaseFrame(){
 if(location.hash!=='#/compras'){location.hash='#/compras';route()}
 const frame=$('#purchasePrototypeFrame');
 if(!frame.contentWindow?.prepareAssistantPurchase)await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{frame.removeEventListener('load',loaded);reject(new Error('Aguarde a área de compras carregar e tente novamente.'))},12000);function loaded(){clearTimeout(timer);resolve()}frame.addEventListener('load',loaded,{once:true})});
 await frame.contentWindow.purchasingReady;return frame.contentWindow;
}
window.CDLAssistantAdapter={
 db:()=>db,
 auth:async()=>{if(!db)return null;const {data}=await db.auth.getUser();return data.user&&profile?.active?{userId:data.user.id}:null},
 context:()=>({kpiContext:location.hash==='#/kpis'?document.querySelector('#kpiModuleFrame')?.contentWindow?.getKpiAssistantContext?.():null,module:({'nova':'demandas',plano:'demandas',dashboard:'demandas','nova-ideia':'ideias',ideias:'ideias',compras:'compras','compras-triagem':'compras',kpis:'kpis'})[location.hash.slice(2)]||'todos'}),
 begin:async(module)=>{
  if(module==='compras'){const frame=await assistantPurchaseFrame();return frame.beginAssistantPurchase()}
  const form=$(module==='demandas'?'#demandForm':module==='ideias'?'#ideaForm':'#absent');
  if(!form)throw new Error('Para o orçamento, abra o OBZ e selecione uma rubrica. Para KPIs, use Analisar desvio.');
  if(!form.dataset.assistantToken)form.dataset.assistantToken=crypto.randomUUID();
  if(module==='demandas'){
   if(!form.elements.requester.value)form.elements.requester.value=profile.name||'';
   if(!form.elements.email.value)form.elements.email.value=session.user.email||'';
  }else{
   if(!form.elements.author.value)form.elements.author.value=profile.name||'';
   if(!form.elements.email.value)form.elements.email.value=session.user.email||'';
  }
  location.hash=module==='demandas'?'#/nova':'#/nova-ideia';requestAnimationFrame(()=>form.scrollIntoView({behavior:'smooth',block:'start'}));
  return window.CDLAssistantForms.snapshot(form,assistantMappings[module]);
 },
 snapshot:async(module)=>{
  if(module==='compras'){const f=$('#purchasePrototypeFrame');return f.contentWindow?.assistantPurchaseSnapshot?.()||{fields:{},missing:[],options:{},required:[],token:null}}
  if(location.hash!==(module==='demandas'?'#/nova':'#/nova-ideia'))return{fields:{},options:{},required:[],missing:[],token:null};
  const form=$(module==='demandas'?'#demandForm':module==='ideias'?'#ideaForm':'#absent');return window.CDLAssistantForms.snapshot(form,assistantMappings[module]||{});
 },
 applyDraft:async(module,fields,context)=>{
  if(module==='compras'){const frame=await assistantPurchaseFrame();return frame.prepareAssistantPurchase(fields,context)}
  const form=$(module==='demandas'?'#demandForm':module==='ideias'?'#ideaForm':'#absent');
  if(!form||form.dataset.assistantToken!==context.formToken)throw new Error('O formulário mudou. Inicie uma nova tarefa.');
  return window.CDLAssistantForms.apply(form,assistantMappings[module],fields);
 },
 fieldOptions:(key,values)=>key==='owner_id'?publicAssignmentUsers.filter(x=>x.sector===values.sector).map(x=>({value:x.id,label:x.name})):null,
 focusReview:async(module)=>{
  if(module==='compras')return (await assistantPurchaseFrame()).focusAssistantPurchase();
  return window.CDLAssistantForms.focusReview($(module==='demandas'?'#demandForm':'#ideaForm'));
 }
};
