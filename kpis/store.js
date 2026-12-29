'use strict';
window.KpiStore = (() => {
  const config = window.CDL_CONFIG;
  const client = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey);
  let profile, user, versions = new Map(), owners = new Map(), saving = false;
  const manager = () => ['admin','manager'].includes(profile?.role);
  const canEdit = id => manager() || owners.get(id) === user?.id;
  async function check(result) {
    if (result.error) throw new Error(result.error.message);
    return result.data;
  }
  async function boot() {
    const {data,error} = await client.auth.getSession();
    if (error || !data.session) throw new Error('Entre no Portal da CDL para acessar os KPIs.');
    user = data.session.user;
    profile = await check(await client.from('profiles').select('id,name,role,active,sector').eq('id',user.id).single());
    if (!profile.active) throw new Error('Seu cadastro está inativo. Solicite a revisão à gestão.');
    const [catalog,rows,centralKrs,centralPortfolio] = await Promise.all([
      client.from('kpi_catalog').select('payload').eq('id','2027').single().then(check),
      client.from('kpi_records').select('id,payload,version,owner_id').order('id').then(check),
      client.from('obz_strategy_krs').select('code,indicator,target_2027').eq('fiscal_year',2027),
      client.from('obz_portfolio_targets').select('target_key,service_code,metric,target_2027').eq('fiscal_year',2027),
    ]);
    versions = new Map(rows.map(r=>[r.id,r.version]));
    owners = new Map(rows.map(r=>[r.id,r.owner_id]));
    client.auth.onAuthStateChange((event,session) => {
      if (event === 'SIGNED_OUT' || session && session.user.id !== user.id) {
        document.body.replaceChildren(Object.assign(document.createElement('p'),{textContent:'Sessão encerrada. Entre novamente no Portal da CDL.'}));
      }
    });
    return {catalog:catalog.payload,records:rows.map(r=>({...r.payload,assignedUserId:r.owner_id||null})),central:{krs:centralKrs.data||[],portfolio:centralPortfolio.data||[],unavailable:!!(centralKrs.error||centralPortfolio.error)}};
  }
  async function save(row) {
    if (saving) throw new Error('Aguarde a gravação em andamento.');
    const known = versions.has(row.id);
    if (known ? !canEdit(row.id) : !manager()) throw new Error('Seu perfil permite consultar este indicador. A edição exige um gestor ou responsável atribuído.');
    saving = true;
    try {
      const ownerId = manager() ? row.assignedUserId || null : owners.get(row.id);
      const query = known
        ? client.from('kpi_records').update({payload:row,owner_id:ownerId}).eq('id',row.id).eq('version',versions.get(row.id))
        : client.from('kpi_records').insert({id:row.id,payload:row,owner_id:ownerId});
      const result = await query.select('id,version,owner_id').maybeSingle();
      if (result.error) throw new Error('Não foi possível gravar. '+result.error.message);
      if (!result.data) throw new Error('Este indicador mudou em outro acesso. Copie suas alterações e use Atualizar dados para revisar a versão atual.');
      versions.set(row.id,result.data.version); owners.set(row.id,result.data.owner_id);
      return true;
    } finally { saving = false; }
  }
  async function saveEntries(entries,year,month){
    if(saving)throw new Error('Aguarde a gravação em andamento.');
    if(!entries.length)return [];
    for(const entry of entries)if(!canEdit(entry.id)||!versions.has(entry.id))throw new Error('Você não tem permissão para editar um dos indicadores de origem.');
    saving=true;
    try{
      const result=await client.rpc('save_kpi_entries',{p_entries:entries.map(e=>({...e,version:versions.get(e.id)})),p_year:Number(year),p_month:Number(month)});
      if(result.error)throw new Error(result.error.message);
      const rows=result.data||[];
      if(rows.length!==entries.length)throw new Error('A gravação não foi confirmada. Atualize os dados antes de continuar.');
      for(const row of rows){versions.set(row.id,row.version);owners.set(row.id,row.owner_id)}
      return rows.map(row=>({...row.payload,assignedUserId:row.owner_id||null}));
    }finally{saving=false}
  }
  async function syncObzOwners(){
    if(!manager())throw new Error('Somente gestores podem vincular os responsáveis.');
    if(saving)throw new Error('Aguarde a gravação em andamento.');
    saving=true;
    try{
      const result=await client.rpc('sync_kpi_obz_owners',{p_year:2027});
      if(result.error)throw new Error(result.error.message);
      const rows=await check(await client.from('kpi_records').select('id,payload,version,owner_id').order('id'));
      versions=new Map(rows.map(r=>[r.id,r.version]));owners=new Map(rows.map(r=>[r.id,r.owner_id]));
      return {updated:Number(result.data?.updated||0),records:rows.map(r=>({...r.payload,assignedUserId:r.owner_id||null}))};
    }finally{saving=false}
  }
  async function related() {
    const jobs = [
      ['demand',client.from('demands').select('id,protocol,description,status').eq('active',true).order('created_at',{ascending:false}).limit(500)],
      ['idea',client.from('ideas').select('id,code,title,stage').eq('active',true).order('created_at',{ascending:false}).limit(500)],
      ['purchase',client.from('purchase_requests').select('id,title,status').order('created_at',{ascending:false}).limit(500)],
      ['obz',client.from('obz_centers').select('id,code,name,status').eq('fiscal_year',2027).order('name')],
    ];
    const out = await Promise.all(jobs.map(async ([kind,query]) => {
      const result = await query;
      return {kind,error:result.error?.message,items:(result.data||[]).map(r=>({id:String(r.id),kind,label:(r.protocol||r.code||r.id)+' · '+(r.title||r.description||r.name),status:r.status||r.stage}))};
    }));
    return out;
  }
  async function users() {
    const result = await client.rpc('list_active_assignment_users');
    return result.error ? [] : result.data || [];
  }
  async function audit(id) {
    return check(await client.from('kpi_audit').select('version,created_at,actor_id').eq('indicator_id',id).order('created_at',{ascending:false}).limit(30));
  }
  async function aiStatus() {
    try { const r=await client.functions.invoke('kpi-recommendations',{body:{operation:'status'}}); return !r.error&&r.data?.available===true; } catch { return false; }
  }
  async function analyzeAI(indicatorId,year,month) {
    const r=await client.functions.invoke('kpi-recommendations',{body:{indicatorId,year,month}});
    if(r.error||r.data?.error)throw new Error(r.data?.error||'A análise por IA não está disponível neste momento.');
    if(r.data.version!==versions.get(indicatorId))throw new Error('Indicador alterado em outro acesso. Atualize os dados.');
    return r.data;
  }
  async function createActionDemand(indicatorId,recommendationId,ownerId,deadline) {
    const data=await check(await client.rpc('create_kpi_action_demand',{p_indicator:indicatorId,p_recommendation:recommendationId,p_owner:ownerId,p_deadline:deadline,p_version:versions.get(indicatorId)}));
    const record=await check(await client.from('kpi_records').select('payload,version,owner_id').eq('id',indicatorId).single());
    versions.set(indicatorId,record.version);owners.set(indicatorId,record.owner_id);
    return {demand:data,record:record.payload};
  }
  async function actionLinks(indicatorId) {
    const links=await check(await client.from('kpi_recommendation_demands').select('recommendation_id,demand_id').eq('indicator_id',indicatorId));
    if(!links.length)return [];
    const demands=await check(await client.from('demands').select('id,protocol,description,status,deadline').in('id',links.map(l=>l.demand_id)));
    return links.map(l=>({...l,demand:demands.find(d=>d.id===l.demand_id)}));
  }
  return {boot,save,saveEntries,syncObzOwners,related,audit,users,aiStatus,analyzeAI,createActionDemand,actionLinks,canEdit,manager,profile:()=>profile};
})();
