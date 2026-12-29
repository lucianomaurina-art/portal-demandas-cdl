const C=window.CDL_CONFIG||{};
const configured=Boolean(C.supabaseUrl&&C.supabaseAnonKey);
const db=configured?window.supabase.createClient(C.supabaseUrl,C.supabaseAnonKey):null;
const NUCLEI=['CDL Mulher','CDL Jovem','CDL Innova','CDL Cultura','Caminhos de Hamburgo Velho','Conselho','Diretoria','Outro'];
const SECTORS=['Marketing e Comunicação','Comercial','Relacionamento e Atendimento','Financeiro e Administrativo','TI, CRM e Automação','Eventos','Gestão Executiva','Presidência e Conselho','Outro'];
const PRIORITIES=['Urgente','Alta','Média','Baixa'];
const STATUSES=['Não iniciado','Em andamento','Aguardando retorno','Concluído','Cancelado'];
let postLoginRoute=null, pendingDemandOpen=null, session=null, demands=[], profile=null, assignmentUsers=[], publicAssignmentUsers=[], activeScope='all', viewMode='table',notificationTimer=null,notifications=[],soundEnabled=false;
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function fillSelect(el,items,first='Selecione'){el.innerHTML=`<option value="">${first}</option>`+items.map(v=>`<option>${esc(v)}</option>`).join('')}
fillSelect($('[name=nucleus]'),NUCLEI);fillSelect($('[name=sector]'),SECTORS);fillSelect($('[name=priority]'),PRIORITIES);$('[name=priority]').value='Média';
fillSelect($('#filterStatus'),STATUSES,'Todos os status');fillSelect($('#filterNucleus'),NUCLEI,'Todos os núcleos');fillSelect($('#filterPriority'),PRIORITIES,'Todas as prioridades');
fillSelect($('#filterSector'),SECTORS,'Todos os setores');
fillSelect($('#editForm [name=nucleus]'),NUCLEI);fillSelect($('#editForm [name=sector]'),SECTORS);fillSelect($('#editForm [name=priority]'),PRIORITIES);fillSelect($('#editForm [name=status]'),STATUSES);
const protectedViews = ['plano', 'ideias', 'dashboard', 'usuarios', 'compras', 'compras-triagem', 'kpis', 'calculadora-leads'];
const portalModules = {
  inicio: 'inicio',
  nova: 'demandas',
  plano: 'demandas',
  dashboard: 'demandas',
  'nova-ideia': 'ideias',
  ideias: 'ideias',
  compras: 'compras',
  kpis: 'kpis',
  'calculadora-leads': 'leads',
  'compras-triagem': 'compras',
};

function route() {
  const requested = location.hash.startsWith('#/') ? location.hash.slice(2) : '';
  const id = requested && document.getElementById(requested)?.classList.contains('view') ? requested : 'inicio';
  if (id !== 'compras') closePurchasePrototype();
  if (id !== 'calculadora-leads') {
    const frame = $('#leadsModuleFrame');
    frame.removeAttribute('src');
    frame.hidden = true;
  }
  if (id !== 'kpis' && $('#kpiModuleFrame')?.hasAttribute('src')) { $('#kpiModuleFrame').removeAttribute('src'); $('#kpiModuleFrame').hidden=true; }
  $$('.view').forEach(view => view.classList.add('hidden'));
  if (!configured) {
    $('#setup').classList.remove('hidden');
    return;
  }
  if (protectedViews.includes(id) && !session) {
    postLoginRoute = '#/' + id;
    location.hash = '#/login';
    return;
  }
  if (id !== 'login') postLoginRoute = null;
  if (id === 'usuarios' && profile?.role !== 'admin') {
    location.hash = '#/plano';
    return;
  }
  $$('.portal-switcher [data-module]').forEach(link => {
    if (link.dataset.module === portalModules[id]) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
  document.getElementById(id).classList.remove('hidden');
  if (id === 'plano') loadWorkspace().then(() => {
    if (pendingDemandOpen && location.hash === '#/plano') {
      const demandId = pendingDemandOpen;
      pendingDemandOpen = null;
      openEdit(demandId);
    }
  });
  if (id === 'kpis') openKpiModule();
  if (id === 'calculadora-leads') openLeadsModule();
  if (id === 'compras') openPurchasePrototype();
  if (id === 'compras-triagem') loadPurchaseModule();
  if (id === 'ideias' && typeof loadIdeas === 'function') loadIdeas();
  if (id === 'dashboard') loadDemands(true);
  if (id === 'usuarios') loadProfiles();
}
function setAuthUI(){$$('.admin-only').forEach(x=>x.classList.toggle('hidden',!session));$('#usersNav').classList.toggle('hidden',!session||profile?.role!=='admin');$('#notificationCenter').classList.toggle('hidden',!session);$('#authButton').textContent=session?'Sair':'Área administrativa'}
window.addEventListener('hashchange',route);
$('#authButton').onclick=async()=>{if(session){stopNotifications();await db.auth.signOut();session=null;setAuthUI();location.hash='#/inicio'}else location.hash='#/login'};
async function loadPublicAssignmentUsers(){const select=$('#demandForm [name=owner_id]'),{data,error}=await db.rpc('list_demand_assignment_options');if(error){select.innerHTML='<option value="">Responsáveis indisponíveis</option>';select.disabled=true;return}publicAssignmentUsers=data||[];renderPublicAssignmentUsers()}
function renderPublicAssignmentUsers(){const form=$('#demandForm'),sector=form.elements.sector.value,select=form.elements.owner_id,rows=publicAssignmentUsers.filter(x=>x.sector===sector);select.disabled=!sector||!rows.length;select.innerHTML=!sector?'<option value="">Selecione primeiro o setor de destino</option>':rows.length?'<option value="">Selecione o responsável</option>'+rows.map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join(''):'<option value="">Nenhum usuário ativo cadastrado neste setor</option>'}
$('#demandForm [name=sector]').addEventListener('change',renderPublicAssignmentUsers);
$('#demandForm').onsubmit=async e=>{e.preventDefault();const btn=$('#sendButton'),msg=$('#formMessage'),f=Object.fromEntries(new FormData(e.currentTarget));if(!f.owner_id){msg.className='message error';msg.textContent='Selecione um responsável ativo do setor escolhido.';return}btn.disabled=true;msg.className='message';msg.textContent='Registrando...';const {data,error}=await db.rpc('submit_demand_with_assignee',{p_requester:f.requester,p_email:f.email||null,p_nucleus:f.nucleus,p_sector:f.sector,p_owner_id:f.owner_id,p_description:f.description,p_expected_result:f.expected_result,p_deadline:f.deadline,p_priority:f.priority,p_notes:f.notes||null});if(error){btn.disabled=false;msg.classList.add('error');msg.textContent='Não foi possível registrar. '+error.message;return}msg.textContent='Demanda registrada. Notificando o responsável...';const {error:notificationError}=await db.functions.invoke('notificar-nova-demanda',{body:{protocol:data}});let notificationReason='';if(notificationError?.context){try{const detail=await notificationError.context.json();notificationReason=detail?.error||''}catch(_e){}}btn.disabled=false;msg.classList.add('success');msg.textContent=notificationError?`Demanda registrada com sucesso. Protocolo ${data}. O e-mail não foi enviado${notificationReason?`: ${notificationReason}`:'.'}`:`Demanda registrada com sucesso. Protocolo ${data}. O responsável foi notificado por e-mail.`;if(notificationError)console.error('Falha ao notificar responsável:',notificationReason||notificationError);e.currentTarget.reset();delete e.currentTarget.dataset.assistantToken;$('[name=priority]').value='Média';renderPublicAssignmentUsers();window.dispatchEvent(new CustomEvent('cdl-assistant-saved',{detail:{module:'demandas'}}))};
$('#loginForm').onsubmit=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.currentTarget)),msg=$('#loginMessage');msg.textContent='Entrando...';const {data,error}=await db.auth.signInWithPassword({email:f.email,password:f.password});if(error){msg.className='message error';msg.textContent='E-mail ou senha inválidos.';return}session=data.session;await loadProfile();setAuthUI();const target=postLoginRoute||'#/inicio';postLoginRoute=null;location.hash=target};
async function loadProfile(){profile=null;if(!session)return;const {data,error}=await db.from('profiles').select('name,sector,role,active').eq('id',session.user.id).maybeSingle();if(!error&&data?.active!==false)profile=data;activeScope=profile?.role==='admin'?'all':profile?.sector?'sector':'all';if(profile?.role==='admin')clearDemandFilters();$('#planGreeting').textContent=profile?.role==='admin'?`Olá, ${profile.name||'administrador'}. Você está na visão Geral e pode acompanhar todas as demandas da CDL.`:profile?.name?`Olá, ${profile.name}. Acompanhe as demandas do seu setor e da CDL.`:'Acompanhe e atualize as solicitações em um único ambiente.';startNotifications()}
async function loadWorkspace(){await loadProfile();await loadAssignmentUsers();await loadDemands()}
async function loadAssignmentUsers(){const {data,error}=await db.rpc('list_active_assignment_users');if(error){assignmentUsers=[];toast('Não foi possível carregar os responsáveis cadastrados.');return}assignmentUsers=data||[]}
function assignmentOptions(d={}){const linked=d.assignee_id&&assignmentUsers.some(x=>x.id===d.assignee_id),legacy=d.assignee&&!linked?`<option value="" selected>${esc(d.assignee)} — sem vínculo de e-mail</option>`:'<option value="">Não definido</option>';return legacy+assignmentUsers.map(x=>`<option value="${x.id}" ${x.id===d.assignee_id?'selected':''}>${esc(x.name||x.email)}${x.sector?' — '+esc(x.sector):''}</option>`).join('')}
async function loadProfiles(){const {data,error}=await db.from('profiles').select('*').order('name');if(error){toast('Não foi possível carregar os usuários. Execute a atualização do banco.');return}const rows=data||[];$('#emptyProfiles').classList.toggle('hidden',rows.length>0);$('#profileRows').innerHTML=rows.map(p=>`<tr><td><input data-profile="${p.id}" data-profile-field="name" value="${esc(p.name||'')}" placeholder="Nome"></td><td>${esc(p.email||'')}</td><td><select data-profile="${p.id}" data-profile-field="sector"><option value="">Sem setor</option>${SECTORS.map(x=>`<option ${x===p.sector?'selected':''}>${esc(x)}</option>`).join('')}</select></td><td><select data-profile="${p.id}" data-profile-field="role"><option value="collaborator" ${p.role==='collaborator'?'selected':''}>Colaborador</option><option value="manager" ${p.role==='manager'?'selected':''}>Gestor</option><option value="admin" ${p.role==='admin'?'selected':''}>Administrador</option></select></td><td><input class="active-check" type="checkbox" data-profile="${p.id}" data-profile-field="active" ${p.active?'checked':''}></td></tr>`).join('');$$('[data-profile-field]').forEach(x=>x.onchange=()=>updateProfile(x))}
async function updateProfile(el){el.disabled=true;const value=el.type==='checkbox'?el.checked:(el.value||null);const {error}=await db.from('profiles').update({[el.dataset.profileField]:value,updated_at:new Date().toISOString()}).eq('id',el.dataset.profile);el.disabled=false;toast(error?'Erro ao atualizar usuário: '+error.message:'Usuário atualizado.')}
async function loadDemands(toDashboard=false){let result=profile?.role==='admin'?await db.rpc('list_admin_demands'):await db.from('demands').select('*').order('deadline',{ascending:true});if(result.error&&profile?.role==='admin')result=await db.from('demands').select('*').order('deadline',{ascending:true});const {data,error}=result;if(error){toast(error.message);return}demands=(data||[]).sort((a,b)=>String(a.deadline).localeCompare(String(b.deadline)));if(toDashboard)renderDashboard();else renderTable()}
function clearDemandFilters(){['search','filterStatus','filterNucleus','filterSector','filterPriority'].forEach(id=>{const el=$('#'+id);if(el)el.value=''});activeScope='all'}
function userName(){return profile?.name||session?.user?.email?.split('@')[0]||''}
function inScope(d,scope=activeScope){const today=new Date().toISOString().slice(0,10),isActive=d.active!==false;if(scope==='inactive')return profile?.role==='admin'&&!isActive;if(!isActive)return false;if(scope==='sector')return profile?.sector?d.sector===profile.sector:true;if(scope==='mine')return d.assignee_id===session?.user?.id||(!d.assignee_id&&normalizeHeader(d.assignee)===normalizeHeader(userName()));if(scope==='late')return d.deadline<today&&!['Concluído','Cancelado'].includes(d.status);if(scope==='done')return d.status==='Concluído';return true}
function filtered(){const q=$('#search').value.toLowerCase(),s=$('#filterStatus').value,n=$('#filterNucleus').value,t=$('#filterSector').value,p=$('#filterPriority').value;return demands.filter(d=>inScope(d)&&(!q||`${d.protocol} ${d.description} ${d.requester} ${d.assignee||''} ${d.notes||''}`.toLowerCase().includes(q))&&(!s||d.status===s)&&(!n||d.nucleus===n)&&(!t||d.sector===t)&&(!p||d.priority===p))}
function options(items,current){return items.map(x=>`<option ${x===current?'selected':''}>${esc(x)}</option>`).join('')}
function priorityClass(p){return {Urgente:'urgent',Alta:'high','Média':'medium',Baixa:'low'}[p]||'low'}
function scopeCount(scope){return demands.filter(d=>inScope(d,scope)).length}
function renderScopeTabs(){$$('#scopeTabs button').forEach(b=>{if(b.dataset.scope==='inactive')b.classList.toggle('hidden',profile?.role!=='admin');b.classList.toggle('active',b.dataset.scope===activeScope);b.querySelector('span').textContent=scopeCount(b.dataset.scope);if(b.dataset.scope==='sector'){b.firstChild.textContent=profile?.sector?`${profile.sector} `:'Meu setor ';b.disabled=!profile?.sector}})}
function renderTable(){const rows=filtered();renderScopeTabs();$('#resultCount').textContent=`${rows.length} ${rows.length===1?'demanda':'demandas'}`;$('#viewHint').textContent=viewMode==='kanban'?'Arraste os cartões entre as colunas para atualizar o status.':'As alterações feitas na tabela são salvas automaticamente.';$('#emptyTable').classList.toggle('hidden',rows.length>0);$('#demandRows').innerHTML=rows.map(d=>`<tr><td><strong>${esc(d.protocol)}</strong><br><small>${esc(d.sector)}</small></td><td class="demand-cell"><strong title="${esc(d.description)}">${esc(d.description)}</strong><br><small>${esc(d.requester)} · ${new Date(d.created_at).toLocaleDateString('pt-BR')}</small></td><td><input class="date-input" type="date" data-id="${d.id}" data-field="deadline" value="${esc(d.deadline)}"></td><td><select data-id="${d.id}" data-field="priority">${options(PRIORITIES,d.priority)}</select></td><td><select data-id="${d.id}" data-field="status">${options(STATUSES,d.status)}</select></td><td><select data-id="${d.id}" data-owner>${assignmentOptions(d)}</select></td><td><button class="row-action" data-edit="${d.id}">Abrir</button></td></tr>`).join('');renderKanban(rows);bindWorkspaceControls()}
function statusSlug(status){return {'Não iniciado':'not-started','Em andamento':'in-progress','Aguardando retorno':'waiting','Concluído':'completed','Cancelado':'cancelled'}[status]||'not-started'}
function renderKanban(rows=filtered()){const groups=STATUSES;$('#kanbanView').innerHTML=groups.map(status=>{const cards=rows.filter(d=>d.status===status),slug=statusSlug(status);return `<section class="kanban-column ${slug}" data-drop-status="${esc(status)}"><header><div><i></i><strong>${esc(status)}</strong></div><span>${cards.length}</span></header><div class="kanban-dropzone">${cards.map(d=>`<article class="kanban-card summary-card" draggable="true" data-demand-id="${d.id}" data-edit="${d.id}"><div><strong>${esc(d.protocol)}</strong><span class="badge ${priorityClass(d.priority)}">${esc(d.priority)}</span></div><dl><div><dt>Quem cadastrou</dt><dd>${esc(d.requester)}</dd></div><div><dt>Finalidade</dt><dd class="summary-purpose" title="${esc(d.expected_result)}">${esc(d.expected_result)}</dd></div><div><dt>Responsável</dt><dd>${esc(d.assignee||'Não definido')}</dd></div><div><dt>Data de registro</dt><dd>${new Date(d.created_at).toLocaleDateString('pt-BR')}</dd></div><div><dt>Status</dt><dd>${esc(d.status)}</dd></div></dl></article>`).join('')||'<p class="column-empty">Solte uma demanda aqui</p>'}</div></section>`}).join('');bindKanban()}
function bindKanban(){$$('#kanbanView .kanban-card').forEach(card=>{card.ondragstart=e=>{e.dataTransfer.setData('text/plain',card.dataset.demandId);e.dataTransfer.effectAllowed='move';card.classList.add('dragging')};card.ondragend=()=>{$$('#kanbanView .kanban-column').forEach(c=>c.classList.remove('drag-over'));card.classList.remove('dragging')};card.onclick=e=>{if(!card.classList.contains('dragging'))openEdit(card.dataset.edit)}});$$('#kanbanView .kanban-column').forEach(column=>{column.ondragover=e=>{e.preventDefault();e.dataTransfer.dropEffect='move';column.classList.add('drag-over')};column.ondragleave=e=>{if(!column.contains(e.relatedTarget))column.classList.remove('drag-over')};column.ondrop=async e=>{e.preventDefault();column.classList.remove('drag-over');const id=e.dataTransfer.getData('text/plain'),d=demands.find(x=>x.id===id),status=column.dataset.dropStatus;if(!d||d.status===status)return;const previous=d.status;d.status=status;renderTable();const {error}=await db.from('demands').update({status,updated_at:new Date().toISOString()}).eq('id',id);if(error){d.status=previous;renderTable();toast('Não foi possível mover a demanda: '+error.message);return}toast(`Demanda movida para ${status}.`)}})}
function bindWorkspaceControls(){$$('[data-field]').forEach(x=>x.onchange=()=>updateDemand(x));$$('[data-owner]').forEach(x=>x.onchange=()=>assignDemandOwner(x.dataset.id,x.value,x));$$('#tableView [data-edit]').forEach(x=>x.onclick=()=>openEdit(x.dataset.edit));$('#tableView').classList.toggle('hidden',viewMode!=='table');$('#kanbanView').classList.toggle('hidden',viewMode!=='kanban')}
async function assignDemandOwner(id,ownerId,el){if(el)el.disabled=true;const {error}=await db.rpc('set_demand_assignee',{p_demand_id:id,p_owner_id:ownerId||null});if(el)el.disabled=false;if(error){toast('Erro ao definir responsável: '+error.message);await loadDemands();return false}const d=demands.find(x=>x.id===id),owner=assignmentUsers.find(x=>x.id===ownerId);if(d){d.assignee_id=owner?.id||null;d.assignee=owner?.name||owner?.email||null;d.updated_at=new Date().toISOString()}renderTable();toast(owner?'Responsável vinculado e lembretes habilitados.':'Responsável removido.');return true}
async function updateDemand(el){el.disabled=true;const payload={[el.dataset.field]:el.value||null,updated_at:new Date().toISOString()};const {error}=await db.from('demands').update(payload).eq('id',el.dataset.id);el.disabled=false;if(error){toast('Erro ao atualizar: '+error.message);await loadDemands();return}const d=demands.find(x=>x.id===el.dataset.id);if(d)Object.assign(d,payload);renderTable();toast('Alteração salva.')}
function openEdit(id){const d=demands.find(x=>x.id===id);if(!d)return;const f=$('#editForm');f.elements.assignee_id.innerHTML=assignmentOptions(d);Object.keys(d).forEach(k=>{if(f.elements[k])f.elements[k].value=d[k]??''});$('#editTitle').textContent=`${d.protocol} — Editar demanda`;const toggle=$('#toggleDemandActive');toggle.dataset.id=d.id;toggle.dataset.active=String(d.active!==false);toggle.textContent=d.active===false?'Reativar demanda':'Inativar demanda';toggle.classList.toggle('hidden',profile?.role!=='admin');$('#editModal').classList.remove('hidden');document.body.style.overflow='hidden';loadDemandPurchaseDecision(d)}
let demandPurchaseRequest = 0;
const purchaseDecision = $('#demandPurchaseDecision');
const savePurchaseDecision = $('#saveDemandPurchaseDecision');
const purchaseStatus = $('#demandPurchaseStatus');
const purchaseActions = $('#demandPurchaseActions');
const purchaseList = $('#linkedPurchaseDrafts');
const unlinkedPurchase = $('#unlinkedPurchaseDraft');
const linkPurchase = $('#linkPurchaseDraft');
const purchaseDialog = $('#purchaseDraftDialog');
const purchaseDraftForm = $('#purchaseDraftForm');
const purchaseRecordDialog = $('#purchaseRecordDialog');
const purchaseRecordFields = 'id,title,requester,purpose,registered_name,demand_id,created_by,status,decision_note,demands(protocol,expected_result)';
let purchaseModuleRequest = 0;
const purchaseStages = {draft:'Rascunho',submitted:'Em triagem',triaged:'Triagem concluída',returned:'Devolvida para ajuste',rejected:'Rejeitada'};
const editablePurchase = row => ['draft','returned'].includes(row.status) && (profile?.role==='admin' || row.created_by===session?.user.id);
const purchasePilotYear = 2026;

function openPurchaseRecord(row) {
  if (!session || !profile?.active) return;
  $('#purchaseRecordTitle').textContent = purchaseProtocol(row.id) + ' · ' + row.title;
  $('#purchaseRecordContent').innerHTML = `<p><strong>Situação</strong> · ${esc(purchaseStages[row.status])}</p>
    <p><strong>Registrado por</strong> · ${esc(row.registered_name || 'Não informado')}</p>
    <p><strong>Solicitante</strong> · ${esc(row.requester || 'Não informado')}</p>
    <p><strong>Motivo da necessidade</strong> · ${esc(row.purpose || 'Não informado')}</p>
    <p><strong>Origem</strong> · ${esc(row.demands?.protocol || (row.demand_id ? 'Demanda vinculada' : 'Compra independente'))}</p>
    ${row.decision_note ? '<p><strong>Parecer</strong> · '+esc(row.decision_note)+'</p>' : ''}`;
  $('#purchaseRecordStatus').textContent = '';
  const source = $('#purchaseSourceDemand');
  source.hidden = !row.demand_id;
  source.onclick = () => {
    purchaseRecordDialog.close();
    if (location.hash === '#/plano' && demands.some(d => d.id === row.demand_id)) {
      openEdit(row.demand_id);
      return;
    }
    pendingDemandOpen = row.demand_id;
    if (location.hash === '#/plano') route(); else location.hash = '#/plano';
  };
  if (!purchaseRecordDialog.open) purchaseRecordDialog.showModal();
  const send = $('#submitPurchasePilot');
  send.classList.toggle('hidden',!editablePurchase(row));
  send.onclick = () => changePurchaseStatus(row,'submitted');
  const triage = $('#purchaseTriageForm');
  triage.reset();
  triage.classList.toggle('hidden',!(profile.role==='admin'&&row.status==='submitted'));
  triage.onsubmit = event => {
    event.preventDefault();
    changePurchaseStatus(row,event.submitter.value,triage.elements.decision_note.value.trim());
  };
  loadPurchaseItems(row);
}

window.sendKanbanQuoteToDrive = async (source, file, itemId, uploadId) => {
  const frame = $('#purchasePrototypeFrame');
  if (source !== frame.contentWindow || frame.hidden || !session || !profile?.active) {
    throw new Error('Entre no Portal de Demandas para enviar ao Drive.');
  }
  const body = new FormData();
  body.set('source', 'kanban');
  body.set('file', file);
  body.set('item_id', itemId);
  body.set('upload_id', uploadId);
  const {data,error} = await db.functions.invoke('compras-cotacao-drive', {body});
  if (error) {
    const detail = await error.context?.json?.().catch(() => null);
    throw new Error(detail?.error || 'Não foi possível enviar ao Drive. Tente novamente.');
  }
  return data.drive_url;
};

function purchaseFrameIsActive(source) {
  const frame = $('#purchasePrototypeFrame');
  return source === frame.contentWindow && !frame.hidden && session && profile?.active;
}

const signedOrdersBucket = 'purchase-signed-orders';
window.uploadSignedPurchaseOrder = async (source, file, orderId, uploadId) => {
  if (!purchaseFrameIsActive(source) || profile.role !== 'admin') throw new Error('Apenas administradores podem anexar ordens assinadas.');
  if (!Number.isSafeInteger(orderId) || !/^[0-9a-f-]{36}$/i.test(uploadId)) throw new Error('Identificação da ordem inválida.');
  const userId = session.user.id;
  const path = orderId + '/' + uploadId + '.pdf';
  const {error} = await db.storage.from(signedOrdersBucket).upload(path, file, {contentType:'application/pdf'});
  if (!purchaseFrameIsActive(source) || session.user.id !== userId) throw new Error('Sessão encerrada.');
  if (error) throw new Error(error.message || 'Não foi possível enviar o PDF.');
  return path;
};

window.downloadSignedPurchaseOrder = async (source, path) => {
  if (!purchaseFrameIsActive(source)) throw new Error('Entre no Portal de Demandas para baixar a ordem.');
  const userId = session.user.id;
  const {data,error} = await db.storage.from(signedOrdersBucket).download(path);
  if (!purchaseFrameIsActive(source) || session.user.id !== userId) throw new Error('Sessão encerrada.');
  if (error || !data) throw new Error(error?.message || 'Não foi possível baixar o PDF assinado.');
  return data;
};

window.purchasePortalProfile = source => {
  if (!purchaseFrameIsActive(source)) return null;
  return {id: session.user.id, name: userName(), role: profile.role, email: session.user.email?.toLowerCase()};
};

window.loadPurchasePortalState = async source => {
  if (!purchaseFrameIsActive(source)) throw new Error('Entre no portal para consultar as compras.');
  const userId = session.user.id;
  const {data,error} = await db.from('purchase_portal_states')
    .select('payload,version,updated_at').eq('singleton',true).single();
  if (!purchaseFrameIsActive(source) || session.user.id !== userId) throw new Error('Sessão encerrada.');
  if (error) throw new Error('Não foi possível carregar as solicitações compartilhadas: '+error.message);
  return data;
};

window.savePurchasePortalState = async (source, payload, expectedVersion) => {
  if (!purchaseFrameIsActive(source)) throw new Error('Entre no portal para salvar as compras.');
  const userId = session.user.id;
  const {data,error} = await db.rpc('save_purchase_portal_state', {
    p_payload: payload,
    p_expected_version: expectedVersion,
  });
  if (!purchaseFrameIsActive(source) || session.user.id !== userId) throw new Error('Sessão encerrada.');
  if (error) {
    const conflict = error.code === '40001' || String(error.message).includes('PURCHASE_STATE_CONFLICT');
    const wrapped = new Error(conflict ? 'CONFLITO_DE_VERSAO' : error.message);
    wrapped.code = conflict ? 'CONFLICT' : error.code;
    throw wrapped;
  }
  return Number(data);
};

function isPurchasingDemandEligible(demand) {
  return inScope(demand, 'mine') && demand.status !== 'Concluído';
}

window.loadPurchasingDemands = async source => {
  if (!purchaseFrameIsActive(source)) throw new Error('Entre no portal para consultar suas demandas.');
  const userId = session.user.id;
  let result = profile.role === 'admin' ? await db.rpc('list_admin_demands') : await db.from('demands').select('*');
  if (result.error && profile?.role === 'admin') result = await db.from('demands').select('*');
  if (!purchaseFrameIsActive(source) || session.user.id !== userId || result.error) {
    throw new Error('Não foi possível carregar suas demandas.');
  }
  const assigned = (result.data || []).filter(isPurchasingDemandEligible);
  const ids = assigned.map(d => d.id);
  const [decisions, purchases] = ids.length ? await Promise.all([
    db.from('demand_purchase_decisions').select('demand_id,decision').in('demand_id', ids).order('id', {ascending:false}),
    db.from('purchase_requests').select('id,demand_id').in('demand_id', ids)
  ]) : [{data:[]},{data:[]}];
  if (!purchaseFrameIsActive(source) || session.user.id !== userId) throw new Error('Sessão encerrada.');
  return assigned.map(d => ({
    id: d.id, protocol: d.protocol, title: d.expected_result || d.description,
    description: d.description, expectedResult: d.expected_result, requester: d.requester,
    assignee: d.assignee || userName(), sector: d.sector, nucleus: d.nucleus,
    deadline: d.deadline, priority: d.priority, status: d.status,
    decision: decisions.data?.find(row => row.demand_id === d.id)?.decision,
    purchases: purchases.data?.filter(row => row.demand_id === d.id).length,
  }));
};

window.openPurchasingDemand = async (source, id) => {
  if (!purchaseFrameIsActive(source)) return;
  const userId = session.user.id;
  const {data, error} = await db.from('demands').select('*').eq('id',id).maybeSingle();
  if (!purchaseFrameIsActive(source) || session.user.id !== userId) return;
  if (error || !data || !isPurchasingDemandEligible(data)) {
    toast('A demanda não está disponível para este usuário.');
    return;
  }
  demands = [...demands.filter(d => d.id !== id), data];
  openEdit(id);
};

window.loadPurchasingRubrics = async source => {
  if (!purchaseFrameIsActive(source)) throw new Error('Entre no portal para consultar o OBZ.');
  const userId = session.user.id;
  const publications = await db.from('purchase_current_budget_publications')
    .select('id,center_code,center_name,fiscal_year').gte('fiscal_year',2027);
  if (publications.error) throw new Error('Não foi possível consultar as publicações do OBZ.');
  const byId = new Map(publications.data.map(row => [String(row.id),row]));
  const result = [];
  if (byId.size) {
    const size = 500;
    for (let start = 0; ; start += size) {
      const lines = await db.from('purchase_budget_lines')
        .select('publication_id,obz_line_id,description,account_code,approved_amount')
        .in('publication_id',[...byId.keys()]).order('publication_id').order('obz_line_id').range(start,start+size-1);
      if (lines.error) throw new Error('Não foi possível consultar as rubricas publicadas.');
      for (const line of lines.data) {
        const publication = byId.get(String(line.publication_id));
        result.push({
          id:'obz:'+line.publication_id+':'+line.obz_line_id,
          year:publication.fiscal_year, center:publication.center_name, packageCode:publication.center_code,
          name:line.description, account:line.account_code, approved:Math.round(Number(line.approved_amount)*100),
        });
      }
      if (lines.data.length<size) break;
    }
  }
  if (!purchaseFrameIsActive(source) || session.user.id !== userId) throw new Error('Sessão encerrada.');
  return result;
};

function openPurchasePrototype() {
  const frame = $('#purchasePrototypeFrame');
  const status = $('#purchasePrototypeStatus');
  if (!session || !profile?.active) {
    closePurchasePrototype();
    status.textContent = 'Esta área exige um perfil interno ativo.';
    return;
  }
  status.textContent = '';
  frame.hidden = false;
  if (!frame.hasAttribute('src')) frame.src = 'compras/?v=kanban-arraste-lateral-v1';
}

function closePurchasePrototype() {
  const frame = $('#purchasePrototypeFrame');
  if (frame.hasAttribute('src')) frame.removeAttribute('src');
  frame.hidden = true;
}

async function loadPurchaseModule() {
  const request = ++purchaseModuleRequest;
  const status = $('#purchaseModuleStatus'), rows = $('#purchaseModuleRows');
  const create = $('#newPurchaseFromModule');
  rows.replaceChildren();
  create.disabled = true;
  if (!session || !profile?.active) {
    status.textContent = 'Esta área exige um perfil interno ativo.';
    return;
  }
  status.textContent = 'Carregando solicitações…';
  const {data,error} = await db.from('purchase_requests').select(purchaseRecordFields).order('id', {ascending:false}).limit(100);
  if (request !== purchaseModuleRequest || location.hash !== '#/compras-triagem' || !session || !profile?.active) return;
  if (error) {
    status.textContent = 'Não foi possível consultar Compras. Verifique se as migrações foram aplicadas no ambiente de homologação.';
    return;
  }
  create.disabled = false;
  loadPurchasePublicationControls();
  status.textContent = data.length ? `${data.length} solicitação(ões) exibida(s)` : 'Nenhuma solicitação cadastrada.';
  rows.innerHTML = data.map(row => `<article class="entry-card"><div><strong>${purchaseProtocol(row.id)} · ${esc(row.title)}</strong>
    <p>${esc(row.demands?.protocol || (row.demand_id ? 'Demanda vinculada' : 'Compra independente'))} · ${esc(purchaseStages[row.status])}</p>
    <button class="secondary" type="button" data-purchase-record="${row.id}">Abrir solicitação</button></div></article>`).join('');
  rows.querySelectorAll('[data-purchase-record]').forEach(button => {
    button.onclick = () => openPurchaseRecord(data.find(row => String(row.id) === button.dataset.purchaseRecord));
  });
}
const purchaseItemForm = $('#purchaseItemForm');
const purchasePublishForm = $('#purchasePublishForm');
const purchaseUnits = ['unidade','kit','pacote','caixa','fardo','par','dúzia','rolo','folha','frasco','garrafa','saco','bandeja','kg','g','L','mL','m','m²','hora','diária'];
const purchaseMoney = value => Number(value).toLocaleString('pt-BR', {style:'currency', currency:'BRL'});
let purchaseItemContext = null;

async function loadPurchasePublicationControls() {
  const panel = $('#purchasePublishPanel');
  panel.classList.add('hidden');
  if (!session || !profile?.active || profile.role !== 'admin') return;
  const {data,error} = await db.from('obz_centers').select('id,code,name,fiscal_year').eq('status','approved').order('fiscal_year',{ascending:false}).order('code');
  if (!session || !profile?.active || profile.role !== 'admin' || location.hash !== '#/compras-triagem') return;
  panel.classList.remove('hidden');
  const status = $('#purchasePublishStatus');
  purchasePublishForm.elements.center.replaceChildren(new Option('Selecione',''));
  purchasePublishForm.querySelector('button').disabled = Boolean(error || !data?.length);
  if (error) { status.textContent = 'Não foi possível consultar os centros aprovados.'; return; }
  for (const c of data) purchasePublishForm.elements.center.add(new Option(`${c.fiscal_year} · ${c.code} · ${c.name}`,c.id));
  status.textContent = data.length ? 'A publicação registra uma cópia das rubricas aprovadas deste centro.' : 'Nenhum centro aprovado disponível.';
}

purchasePublishForm.onsubmit = async event => {
  event.preventDefault();
  if (!session || !profile?.active || profile.role !== 'admin') return;
  const field = purchasePublishForm.elements.center;
  if (!field.value || !confirm('Publicar as rubricas aprovadas deste centro para Compras?')) return;
  const button = purchasePublishForm.querySelector('button');
  button.disabled = true;
  const {error} = await db.from('purchase_budget_publications').insert({center_id:field.value});
  button.disabled = false;
  $('#purchasePublishStatus').textContent = error?.message || 'Versão publicada para Compras.';
};

async function changePurchaseStatus(row,status,note=null) {
  if (!session || !profile?.active || purchaseItemContext?.row !== row) return;
  if (status==='submitted' && !editablePurchase(row)) return;
  if (status!=='submitted' && (profile.role!=='admin' || row.status!=='submitted' || !note)) return;
  const context=purchaseItemContext;
  if(context.moving)return;
  context.moving=true;
  const {data,error} = await db.from('purchase_requests').update({status,decision_note:note})
    .eq('id',row.id).eq('status',row.status).select(purchaseRecordFields).maybeSingle();
  context.moving=false;
  if (purchaseItemContext!==context || !purchaseRecordDialog.open) return;
  if (error || !data) { $('#purchaseRecordStatus').textContent=error?.message || 'A etapa mudou. Reabra a solicitação.'; return; }
  openPurchaseRecord(data);
  if (location.hash==='#/compras-triagem') loadPurchaseModule();
  if (row.demand_id && $('#editForm').elements.id.value===row.demand_id) loadPurchaseLinks(row.demand_id,demandPurchaseRequest);
}

function renderPurchaseQuotes(list, context, editable) {
  list.querySelectorAll('[data-purchase-quotes]').forEach(async panel => {
    const itemId = panel.dataset.purchaseQuotes;
    const {data, error} = await db.from('purchase_quote_documents')
      .select('supplier_name,final_cents,file_name,drive_id')
      .eq('item_id', itemId).order('supplier_name');
    if (purchaseItemContext !== context || !panel.isConnected) return;
    const results = panel.querySelector('ul');
    if (error) {
      results.innerHTML = '<li>Não foi possível carregar os anexos de cotação.</li>';
      return;
    }
    results.innerHTML = data.map(quote => {
      const url = 'https://drive.google.com/file/d/' + encodeURIComponent(quote.drive_id) + '/view';
      return `<li>${esc(quote.supplier_name)} · ${esc(purchaseMoney(quote.final_cents / 100))}
        · <a href="${url}" target="_blank" rel="noopener noreferrer">${esc(quote.file_name)}</a></li>`;
    }).join('');
    if (!editable) return;
    const form = panel.querySelector('form');
    const status = panel.querySelector('[role="status"]');
    const button = form.querySelector('button');
    let uploadId = crypto.randomUUID();
    form.onchange = () => { uploadId = crypto.randomUUID(); };
    button.disabled = false;
    form.onsubmit = async event => {
      event.preventDefault();
      const payload = new FormData(form);
      const gross = Math.round(Number(payload.get('gross_amount')) * 100);
      const discount = Math.round(Number(payload.get('discount_amount')) * 100);
      if (!Number.isSafeInteger(gross) || !Number.isSafeInteger(discount) || gross <= discount || discount < 0) {
        status.textContent = 'O desconto deve ser menor que o valor bruto.';
        return;
      }
      payload.delete('gross_amount');
      payload.delete('discount_amount');
      payload.set('item_id', itemId);
      payload.set('upload_id', uploadId);
      payload.set('gross_cents', gross);
      payload.set('discount_cents', discount);
      const fields = form.querySelector('fieldset');
      fields.disabled = true;
      status.textContent = 'Enviando cotação ao Drive…';
      const {error} = await db.functions.invoke('compras-cotacao-drive', {body: payload});
      if (purchaseItemContext !== context || !panel.isConnected) return;
      if (error) {
        const details = await error.context?.json?.().catch(() => null);
        fields.disabled = false;
        status.textContent = details?.error || 'Não foi possível enviar a cotação. Tente novamente.';
        return;
      }
      await loadPurchaseItems(context.row);
    };
  });
}

async function loadPurchaseItems(row) {
  const context = {row,publications:[],centers:[],rubricsRequest:0};
  purchaseItemContext = context;
  const fields = purchaseItemForm.elements;
  const status = $('#purchaseRecordStatus'), list = $('#purchaseItemRows');
  const editable = editablePurchase(row);
  const send = $('#submitPurchasePilot');
  send.disabled = true;
  purchaseItemForm.classList.toggle('hidden',!editable);
  purchaseItemForm.reset();
  fields.unit.replaceChildren(new Option('Selecione',''), ...purchaseUnits.map(unit => new Option(unit,unit)));
  fields.publication.replaceChildren(new Option('Informe a data de necessidade',''));
  fields.rubric.replaceChildren(new Option('Selecione o centro',''));
  purchaseItemForm.querySelector('button').disabled = true;
  list.replaceChildren();
  status.textContent = 'Carregando itens…';
  const [items,budget,centers] = await Promise.all([
    db.from('purchase_request_items').select('id,description,activity,quantity,unit,needed_on,estimated_amount,nature,center_code,publication_id,purchase_cost_centers(name),purchase_budget_lines(description)').eq('request_id',row.id).order('id'),
    db.from('purchase_current_budget_publications').select('id,center_code,center_name,fiscal_year').order('center_name'),
    db.from('purchase_cost_centers').select('code,name').order('name')
  ]);
  if (purchaseItemContext !== context || !purchaseRecordDialog.open || !session) return;
  if (items.error || centers.error) { status.textContent = 'Não foi possível carregar itens e centros. Confira a migração do piloto.'; return; }
  list.innerHTML = items.data.map(item => `<li><strong>${esc(item.description)}</strong> · ${esc(item.quantity)} ${esc(item.unit)} · ${esc(item.activity)}<br>
    ${item.nature==='service'?'Serviço':'Material'} · ${esc(item.center_code ? (item.purchase_cost_centers?.name||item.center_code)+' · Piloto 2026' : (item.purchase_budget_lines?.description||'Rubrica')+' · Versão '+item.publication_id)}
    · Estimativa ${esc(item.estimated_amount == null ? 'Não informada' : purchaseMoney(item.estimated_amount))}
    ${editable?'<button type="button" class="secondary" data-remove-purchase-item="'+item.id+'">Remover item</button>':''}<details data-purchase-quotes="${item.id}">
      <summary>Cotações e anexos</summary>
      <ul></ul>
      ${editable ? `<form>
        <fieldset>
          <label>Fornecedor <input name="supplier_name" required maxlength="180"></label>
          <label>Valor bruto (R$) <input name="gross_amount" type="number" min="0.01" step="0.01" required></label>
          <label>Desconto (R$) <input name="discount_amount" type="number" min="0" step="0.01" value="0" required></label>
          <label>Arquivo (PDF, JPG ou PNG até 2 MB) <input name="file" type="file" accept=".pdf,.jpg,.jpeg,.png" required></label>
          <button type="submit" disabled>Anexar cotação</button>
        </fieldset>
        <p role="status"></p>
      </form>` : ''}
    </details></li>`).join('');
  renderPurchaseQuotes(list, context, editable);
  list.querySelectorAll('[data-remove-purchase-item]').forEach(button => {
    button.onclick=async()=>{
      if(purchaseItemContext!==context||!editablePurchase(row)||!confirm('Remover este item do rascunho?'))return;
      button.disabled=true;
      const {data,error}=await db.from('purchase_request_items').delete().eq('id',button.dataset.removePurchaseItem).eq('request_id',row.id).select('id').maybeSingle();
      if(purchaseItemContext!==context||!purchaseRecordDialog.open)return;
      if(error||!data){button.disabled=false;status.textContent=error?.message||'O item não pôde ser removido.';return;}
      await loadPurchaseItems(row);
    };
  });
  context.publications = budget.data || [];
  context.centers = centers.data;
  fields.pilot_center.replaceChildren(new Option('Selecione',''),...centers.data.map(c=>new Option(c.name,c.code)));
  status.textContent = 'Itens de 2026 são classificados por centro, sem consumo do OBZ 2027.';
  send.disabled = !editable || !items.data.length;
  if(editable){
    fields.needed_on.value = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date());
    fields.needed_on.onchange();
  }
}

purchaseItemForm.elements.needed_on.onchange = () => {
  const fields = purchaseItemForm.elements,context=purchaseItemContext;
  if(!context)return;
  const year = Number(fields.needed_on.value.slice(0,4)),pilot=year===purchasePilotYear;
  ++context.rubricsRequest;
  $('#pilotCenterField').classList.toggle('hidden',!pilot);
  $('#publishedCenterField').classList.toggle('hidden',pilot);
  $('#publishedRubricField').classList.toggle('hidden',pilot);
  fields.pilot_center.required=pilot;
  fields.publication.required=fields.rubric.required=!pilot;
  fields.pilot_center.disabled=!pilot;
  fields.publication.disabled=fields.rubric.disabled=pilot;
  if(pilot){purchaseItemForm.querySelector('button').disabled=!context.centers.length;return;}
  const options = context.publications.filter(row => row.fiscal_year === year);
  fields.publication.replaceChildren(new Option(options.length?'Selecione':'Sem publicação para o exercício',''), ...options.map(row => new Option(`${row.center_code} · ${row.center_name} · ${row.fiscal_year}`,row.id)));
  fields.publication.onchange();
};
purchaseItemForm.elements.publication.onchange = async () => {
  const context = purchaseItemContext;
  if (!context) return;
  const request = ++context.rubricsRequest;
  const fields = purchaseItemForm.elements;
  const id = fields.publication.value;
  fields.rubric.replaceChildren(new Option(id?'Carregando rubricas…':'Selecione o centro',''));
  purchaseItemForm.querySelector('button').disabled = true;
  if (!id) return;
  const {data,error} = await db.from('purchase_budget_lines').select('obz_line_id,description,account_code,approved_amount').eq('publication_id',id).order('description');
  if (purchaseItemContext !== context || request !== context.rubricsRequest || !purchaseRecordDialog.open || !session) return;
  if (error) { fields.rubric.replaceChildren(new Option('Falha ao carregar rubricas','')); return; }
  fields.rubric.replaceChildren(new Option('Selecione',''), ...data.map(row => new Option(`${row.account_code ? row.account_code+' · ' : ''}${row.description} · ${purchaseMoney(row.approved_amount)} aprovado`,row.obz_line_id)));
  purchaseItemForm.querySelector('button').disabled = !data.length;
};

purchaseItemForm.onsubmit = async event => {
  event.preventDefault();
  const context = purchaseItemContext, button = purchaseItemForm.querySelector('button');
  if (!context || !session || !profile?.active || !editablePurchase(context.row) || button.disabled) return;
  const fields = new FormData(purchaseItemForm);
  const description = fields.get('description').trim();
  if (!description) return;
  const activity = (context.row.demands?.expected_result?.trim() || context.row.title).slice(0,160);
  const needed_on=fields.get('needed_on'),pilot=Number(needed_on.slice(0,4))===purchasePilotYear;
  button.disabled = true;
  const {error} = await db.from('purchase_request_items').insert({
    request_id:context.row.id,description,activity,quantity:fields.get('quantity'),unit:fields.get('unit'),
    needed_on,nature:fields.get('nature'),estimated_amount:fields.get('estimate') || null,
    center_code:pilot?fields.get('pilot_center'):null,
    publication_id:pilot?null:fields.get('publication'),obz_line_id:pilot?null:fields.get('rubric')
  });
  if (purchaseItemContext !== context || !purchaseRecordDialog.open || !session) return;
  if (error) { button.disabled = false; $('#purchaseRecordStatus').textContent = error.message; return; }
  await loadPurchaseItems(context.row);
};

$('#refreshPurchases').onclick = loadPurchaseModule;
$('#newPurchaseFromModule').onclick = () => openPurchaseDraft(null);
$('#closePurchaseRecord').onclick = () => purchaseRecordDialog.close();
let purchaseDraftDemand = null;
let savedPurchaseDecision = 'pending';

function purchaseProtocol(id) {
  return 'SC-' + String(id).padStart(4, '0');
}

async function loadPurchaseLinks(demandId, request) {
  const linked = db.from('purchase_requests').select(purchaseRecordFields).eq('demand_id', demandId).order('id');
  const available = savedPurchaseDecision === 'yes'
    ? db.from('purchase_requests').select('id,title').is('demand_id', null).order('id', {ascending:false}).limit(100)
    : Promise.resolve({data: []});
  const [links, drafts] = await Promise.all([linked, available]);
  if (request !== demandPurchaseRequest || !session) return;
  if (links.error || drafts.error) {
    purchaseStatus.textContent = 'Não foi possível carregar as solicitações de compra.';
    return;
  }
  purchaseList.innerHTML = links.data.map(row =>
    `<li><strong>${purchaseProtocol(row.id)}</strong> · ${esc(row.title)} · ${esc(purchaseStages[row.status])} <button type="button" class="secondary" data-linked-purchase="${row.id}">Abrir solicitação</button></li>`
  ).join('');
  purchaseList.querySelectorAll('[data-linked-purchase]').forEach(button => {
    button.onclick = () => openPurchaseRecord(links.data.find(row => String(row.id) === button.dataset.linkedPurchase));
  });
  if (links.data.length) {
    purchaseStatus.textContent = links.data.length + ' solicitação(ões) de compra vinculada(s).';
  }
  unlinkedPurchase.innerHTML = '<option value="">Selecione um rascunho sem demanda</option>' +
    drafts.data.map(row => `<option value="${row.id}">${purchaseProtocol(row.id)} · ${esc(row.title)}</option>`).join('');
  linkPurchase.disabled = true;
  purchaseActions.classList.toggle('hidden', savedPurchaseDecision !== 'yes');
}

function openPurchaseDraft(demand) {
  if (!session || !profile?.active) return;
  purchaseDraftDemand = demand;
  purchaseDraftForm.reset();
  purchaseDraftForm.elements.registered_by.value = profile.name?.trim() || session.user.email || 'Usuário interno';
  purchaseDraftForm.elements.title.value = demand?.expected_result?.trim().slice(0, 150) ?? '';
  $('#purchaseDraftOrigin').textContent = demand ? 'Demanda de origem ' + demand.protocol : 'Compra interna sem demanda de origem';
  $('#purchaseDraftStatus').textContent = '';
  purchaseDialog.showModal();
}

$('#newIndependentPurchase').onclick = () => openPurchaseDraft(null);
$('#newLinkedPurchase').onclick = () => {
  if (savedPurchaseDecision !== 'yes') return;
  const demand = demands.find(row => row.id === $('#editForm').elements.id.value);
  if (demand) openPurchaseDraft(demand);
};
$('#cancelPurchaseDraft').onclick = () => purchaseDialog.close();
purchaseDialog.addEventListener('cancel', event => {
  if (purchaseDraftForm.querySelector('[type=submit]').disabled) event.preventDefault();
});
purchaseDraftForm.onsubmit = async event => {
  event.preventDefault();
  const title = purchaseDraftForm.elements.title.value.trim();
  const requester = purchaseDraftForm.elements.requester.value.trim();
  const purpose = purchaseDraftForm.elements.purpose.value.trim();
  if (!title || !requester || !purpose || !session || !profile?.active) return;
  const demandId = purchaseDraftDemand?.id;
  const request = demandPurchaseRequest;
  const submit = purchaseDraftForm.querySelector('[type=submit]');
  const cancel = $('#cancelPurchaseDraft');
  submit.disabled = cancel.disabled = true;
  const result = await db.from('purchase_requests').insert({title, requester, purpose, demand_id: demandId ?? null}).select('id').single();
  submit.disabled = cancel.disabled = false;
  if (result.error) {
    $('#purchaseDraftStatus').textContent = 'Não foi possível salvar o rascunho. Confira a indicação de compra e tente novamente.';
    return;
  }
  purchaseDialog.close();
  toast(purchaseProtocol(result.data.id) + ' criada como rascunho.');
  if (demandId && request === demandPurchaseRequest) await loadPurchaseLinks(demandId, request);
  if (location.hash === '#/compras-triagem') await loadPurchaseModule();
};

unlinkedPurchase.onchange = () => { linkPurchase.disabled = !unlinkedPurchase.value; };
linkPurchase.onclick = async () => {
  if (!session || !profile?.active || !unlinkedPurchase.value || savedPurchaseDecision !== 'yes') return;
  const request = demandPurchaseRequest;
  const demandId = $('#editForm').elements.id.value;
  linkPurchase.disabled = unlinkedPurchase.disabled = true;
  const result = await db.from('purchase_requests').update({demand_id: demandId})
    .eq('id', unlinkedPurchase.value).is('demand_id', null).select('id').maybeSingle();
  unlinkedPurchase.disabled = false;
  if (request !== demandPurchaseRequest || !session) return;
  await loadPurchaseLinks(demandId, request);
  if (request !== demandPurchaseRequest || !session) return;
  if (result.error || !result.data) purchaseStatus.textContent = 'O vínculo não foi salvo. Confira se a solicitação continua disponível.';
};

function showPurchaseDecision(decision) {
  savedPurchaseDecision = decision;
  purchaseDecision.value = decision;
  purchaseStatus.textContent = {
    pending: 'Aguardando avaliação interna.',
    no: 'Demanda sem necessidade de compra.',
    yes: 'Compra necessária · Solicitação ainda não aberta.'
  }[decision];
}

async function loadDemandPurchaseDecision(demand) {
  const request = ++demandPurchaseRequest;
  const internal = Boolean(session && profile?.active && demand.active !== false);
  $('#demandPurchase').classList.toggle('hidden', !internal);
  purchaseDecision.disabled = true;
  savePurchaseDecision.disabled = true;
  purchaseList.replaceChildren();
  purchaseActions.classList.add('hidden');
  if (!internal) return;
  purchaseStatus.textContent = 'Carregando indicação de compra…';
  const {data, error} = await db.from('demand_purchase_decisions')
    .select('decision').eq('demand_id', demand.id)
    .order('id', {ascending: false}).limit(1).maybeSingle();
  if (request !== demandPurchaseRequest || !session) return;
  if (error) {
    purchaseStatus.textContent = 'Não foi possível carregar a indicação de compra.';
    return;
  }
  showPurchaseDecision(data?.decision ?? 'pending');
  purchaseDecision.disabled = false;
  savePurchaseDecision.disabled = false;
  await loadPurchaseLinks(demand.id, request);
}

savePurchaseDecision.onclick = async () => {
  if (!session || !profile?.active || purchaseDecision.disabled) return;
  const request = demandPurchaseRequest;
  const id = $('#editForm').elements.id.value;
  const decision = purchaseDecision.value;
  purchaseDecision.disabled = true;
  savePurchaseDecision.disabled = true;
  const {error} = await db.from('demand_purchase_decisions').insert({demand_id: id, decision});
  if (request !== demandPurchaseRequest || !session) return;
  purchaseDecision.disabled = false;
  savePurchaseDecision.disabled = false;
  if (error) {
    purchaseStatus.textContent = 'Não foi possível salvar a indicação de compra.';
    return;
  }
  showPurchaseDecision(decision);
  purchaseActions.classList.add('hidden');
  await loadPurchaseLinks(id, request);
};

function closeEdit(){demandPurchaseRequest++;$('#editModal').classList.add('hidden');document.body.style.overflow=''}
$('#closeModal').onclick=closeEdit;$('#cancelEdit').onclick=closeEdit;$('#editModal').onclick=e=>{if(e.target===$('#editModal'))closeEdit()};
$('#toggleDemandActive').onclick=async e=>{const btn=e.currentTarget,id=btn.dataset.id,activate=btn.dataset.active==='false';if(!confirm(activate?'Reativar esta demanda?':'Inativar esta demanda? Ela sairá da visualização normal, mas continuará preservada.'))return;btn.disabled=true;const {error}=await db.rpc('set_demand_active',{p_id:id,p_active:activate});btn.disabled=false;if(error){toast('Não foi possível alterar a demanda: '+error.message);return}const d=demands.find(x=>x.id===id);if(d)d.active=activate;closeEdit();activeScope=activate?'all':'inactive';renderTable();toast(activate?'Demanda reativada.':'Demanda inativada.')};
$('#editForm').onsubmit=async e=>{e.preventDefault();const f=Object.fromEntries(new FormData(e.currentTarget));const id=f.id,ownerId=f.assignee_id||null;delete f.id;delete f.assignee_id;for(const k of ['email','notes'])f[k]=f[k]||null;f.updated_at=new Date().toISOString();const btn=e.currentTarget.querySelector('[type=submit]');btn.disabled=true;const {error}=await db.from('demands').update(f).eq('id',id);if(!error){const result=await db.rpc('set_demand_assignee',{p_demand_id:id,p_owner_id:ownerId});if(result.error){btn.disabled=false;toast('Dados salvos, mas não foi possível vincular o responsável: '+result.error.message);return}}btn.disabled=false;if(error){toast('Erro ao salvar: '+error.message);return}const d=demands.find(x=>x.id===id),owner=assignmentUsers.find(x=>x.id===ownerId);if(d)Object.assign(d,f,{assignee_id:owner?.id||null,assignee:owner?.name||owner?.email||null});closeEdit();renderTable();toast('Demanda atualizada com sucesso.')};
function csvCell(v){return `"${String(v??'').replace(/"/g,'""')}"`}
function exportCsv(){const headers=['Protocolo','Data da solicitação','Solicitante','E-mail','Núcleo','Setor','Descrição','Resultado esperado','Prazo','Prioridade','Status','Responsável','Observações','Última atualização'];const rows=filtered().map(d=>[d.protocol,new Date(d.created_at).toLocaleDateString('pt-BR'),d.requester,d.email,d.nucleus,d.sector,d.description,d.expected_result,new Date(d.deadline+'T12:00:00').toLocaleDateString('pt-BR'),d.priority,d.status,d.assignee,d.notes,d.updated_at?new Date(d.updated_at).toLocaleString('pt-BR'):'']);const csv='\ufeff'+[headers,...rows].map(r=>r.map(csvCell).join(';')).join('\r\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=`plano-de-acao-cdl-${new Date().toISOString().slice(0,10)}.csv`;a.click();URL.revokeObjectURL(url)}
$('#exportButton').onclick=exportCsv;
let pendingImports=[];
$('#downloadImportModel').onclick=async e=>{e.preventDefault();const link=e.currentTarget,old=link.textContent;link.textContent='Preparando modelo...';try{const response=await fetch('modelo-importacao-demandas-cdl.base64',{cache:'no-store'});if(!response.ok)throw new Error('Modelo indisponível.');const binary=atob((await response.text()).trim());const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));const url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));const a=document.createElement('a');a.href=url;a.download='modelo-importacao-demandas-cdl.xlsx';a.click();URL.revokeObjectURL(url)}catch(error){toast(error.message)}finally{link.textContent=old}};
const normalizeHeader=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const canonical=(value,items)=>items.find(x=>normalizeHeader(x)===normalizeHeader(value));
function excelDate(value){if(value instanceof Date&&!isNaN(value))return `${value.getFullYear()}-${String(value.getMonth()+1).padStart(2,'0')}-${String(value.getDate()).padStart(2,'0')}`;if(typeof value==='number'){const p=XLSX.SSF.parse_date_code(value);if(p)return `${p.y}-${String(p.m).padStart(2,'0')}-${String(p.d).padStart(2,'0')}`}const s=String(value??'').trim();let m=s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);if(m)return `${m[3]}-${m[2]}-${m[1]}`;m=s.match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?s:''}
function closeImport(){$('#importModal').classList.add('hidden');document.body.style.overflow='';$('#importFile').value='';$('#importResult').className='import-result hidden';$('#confirmImport').disabled=true;pendingImports=[]}
$('#importButton').onclick=()=>{$('#importModal').classList.remove('hidden');document.body.style.overflow='hidden'};$('#closeImport').onclick=closeImport;$('#cancelImport').onclick=closeImport;$('#importModal').onclick=e=>{if(e.target===$('#importModal'))closeImport()};
$('#importFile').onchange=async e=>{const file=e.target.files[0],result=$('#importResult'),confirm=$('#confirmImport');pendingImports=[];confirm.disabled=true;if(!file)return;result.className='import-result';result.textContent='Validando arquivo...';try{const wb=XLSX.read(await file.arrayBuffer(),{type:'array',cellDates:true});const ws=wb.Sheets['Demandas']||wb.Sheets[wb.SheetNames[0]];const raw=XLSX.utils.sheet_to_json(ws,{defval:'',raw:true});if(!raw.length)throw new Error('A planilha não contém demandas preenchidas.');if(raw.length>200)throw new Error('O limite é de 200 demandas por importação.');const errors=[];raw.forEach((source,i)=>{const row={};Object.entries(source).forEach(([k,v])=>row[normalizeHeader(k)]=v);if(Object.values(row).every(v=>String(v).trim()===''))return;const item={requester:String(row.solicitante??'').trim(),email:String(row.email??'').trim(),nucleus:canonical(row.nucleo,NUCLEI),sector:canonical(row.setor,SECTORS),description:String(row.descricao??'').trim(),expected_result:String(row.resultadoesperado??'').trim(),deadline:excelDate(row.prazo),priority:canonical(row.prioridade,PRIORITIES),status:canonical(row.status||'Não iniciado',STATUSES),assignee:String(row.responsavel??'').trim(),notes:String(row.observacoes??'').trim()};const missing=[];if(!item.requester)missing.push('Solicitante');if(!item.nucleus)missing.push('Núcleo inválido');if(!item.sector)missing.push('Setor inválido');if(!item.description)missing.push('Descrição');if(!item.expected_result)missing.push('Resultado esperado');if(!item.deadline)missing.push('Prazo inválido');if(!item.priority)missing.push('Prioridade inválida');if(!item.status)missing.push('Status inválido');if(item.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item.email))missing.push('E-mail inválido');if(missing.length)errors.push(`Linha ${i+2}: ${missing.join(', ')}`);else pendingImports.push(item)});if(errors.length){pendingImports=[];result.className='import-result error';result.innerHTML=`<strong>O arquivo possui ${errors.length} ${errors.length===1?'linha com erro':'linhas com erros'}.</strong><p>Corrija o arquivo antes de importar. Nenhuma demanda foi gravada.</p><ul class="import-errors">${errors.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;return}if(!pendingImports.length)throw new Error('Nenhuma linha preenchida foi encontrada.');result.className='import-result success';result.innerHTML=`<strong>${pendingImports.length} ${pendingImports.length===1?'demanda válida':'demandas válidas'}.</strong><p>O arquivo está pronto para importação.</p>`;confirm.disabled=false}catch(error){result.className='import-result error';result.innerHTML=`<strong>Não foi possível validar o arquivo.</strong><p>${esc(error.message)}</p>`}};
$('#confirmImport').onclick=async()=>{const btn=$('#confirmImport'),result=$('#importResult');if(!pendingImports.length)return;btn.disabled=true;$('#cancelImport').disabled=true;let imported=0;const failures=[];for(let i=0;i<pendingImports.length;i++){const x=pendingImports[i];result.className='import-result';result.innerHTML=`<strong>Importando ${i+1} de ${pendingImports.length}...</strong><p>Não feche esta janela.</p>`;const {data:protocol,error}=await db.rpc('submit_demand',{p_requester:x.requester,p_email:x.email||null,p_nucleus:x.nucleus,p_sector:x.sector,p_description:x.description,p_expected_result:x.expected_result,p_deadline:x.deadline,p_priority:x.priority,p_notes:x.notes||null});if(error){failures.push(`Linha ${i+2}: ${error.message}`);continue}if(x.status!=='Não iniciado'||x.assignee){const {error:updateError}=await db.from('demands').update({status:x.status,assignee:x.assignee||null,updated_at:new Date().toISOString()}).eq('protocol',protocol);if(updateError)failures.push(`${protocol}: cadastrada, mas status/responsável não foram atualizados.`)}imported++}$('#cancelImport').disabled=false;pendingImports=[];if(failures.length){result.className='import-result error';result.innerHTML=`<strong>${imported} importadas; ${failures.length} com falha.</strong><ul class="import-errors">${failures.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`}else{result.className='import-result success';result.innerHTML=`<strong>${imported} ${imported===1?'demanda importada':'demandas importadas'} com sucesso.</strong><p>Todos os protocolos foram gerados e já estão no Plano de Ação.</p>`}await loadDemands()};
function count(field,rows=demands){return rows.reduce((a,d)=>(a[d[field]]=(a[d[field]]||0)+1,a),{})}
function bars(el,data){const max=Math.max(1,...Object.values(data));el.innerHTML=Object.entries(data).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div><div class="bar-head"><span>${esc(k)}</span><strong>${v}</strong></div><div class="bar-track"><div class="bar-fill" style="width:${v/max*100}%"></div></div></div>`).join('')||'<p>Sem dados.</p>'}
function renderDashboard(){const rows=demands.filter(d=>d.active!==false),today=new Date().toISOString().slice(0,10),open=rows.filter(d=>!['Concluído','Cancelado'].includes(d.status)),late=open.filter(d=>d.deadline<today);$('#kpis').innerHTML=[['Total',rows.length],['Em aberto',open.length],['Atrasadas',late.length],['Concluídas',rows.filter(d=>d.status==='Concluído').length]].map(([k,v])=>`<div class="kpi"><strong>${v}</strong><span>${k}</span></div>`).join('');bars($('#statusChart'),count('status',rows));bars($('#nucleusChart'),count('nucleus',rows));$('#deadlines').innerHTML=open.slice(0,8).map(d=>`<div class="deadline-item"><strong>${new Date(d.deadline+'T12:00:00').toLocaleDateString('pt-BR')}</strong><span>${esc(d.description)}</span><span class="badge ${priorityClass(d.priority)}">${esc(d.priority)}</span></div>`).join('')||'<p>Sem demandas abertas.</p>'}
function toast(t){const el=$('#toast');el.textContent=t;el.classList.remove('hidden');setTimeout(()=>el.classList.add('hidden'),3000)}
function notificationKey(suffix){return `cdl_notifications_${session?.user?.id||'guest'}_${suffix}`}
function startNotifications(){if(!session||!profile)return;stopNotifications();notifications=JSON.parse(localStorage.getItem(notificationKey('items'))||'[]');soundEnabled=localStorage.getItem(notificationKey('sound'))==='on';renderNotifications();pollNotifications(true);notificationTimer=setInterval(()=>pollNotifications(false),30000)}
function stopNotifications(){if(notificationTimer)clearInterval(notificationTimer);notificationTimer=null;$('#notificationPanel')?.classList.add('hidden')}
async function pollNotifications(initial=false){if(!session||!profile)return;let since=localStorage.getItem(notificationKey('since'));if(!since){localStorage.setItem(notificationKey('since'),new Date().toISOString());return}if(profile.role!=='admin'&&!profile.sector){localStorage.setItem(notificationKey('since'),new Date().toISOString());return}const found=[];let q=db.from('demands').select('id,protocol,requester,sector,description,created_at').gt('created_at',since).order('created_at',{ascending:true});if(profile.role!=='admin')q=q.eq('sector',profile.sector);const {data:demandRows}=await q;for(const d of demandRows||[])found.push({id:`d-${d.id}`,type:'demand',code:d.protocol,title:`Nova demanda para ${d.sector}`,text:`${d.requester}: ${d.description}`,created_at:d.created_at,read:false});if(profile.role==='admin'){const {data:ideaRows}=await db.from('ideas').select('id,code,author,title,created_at').gt('created_at',since).order('created_at',{ascending:true});for(const i of ideaRows||[])found.push({id:`i-${i.id}`,type:'idea',code:i.code,title:'Nova ideia cadastrada',text:`${i.author}: ${i.title}`,created_at:i.created_at,read:false})}localStorage.setItem(notificationKey('since'),new Date().toISOString());const existing=new Set(notifications.map(n=>n.id)),fresh=found.filter(n=>!existing.has(n.id));if(!fresh.length)return;notifications=[...fresh.reverse(),...notifications].slice(0,40);saveNotifications();renderNotifications();if(!initial&&soundEnabled)playNotificationSound()}
function saveNotifications(){localStorage.setItem(notificationKey('items'),JSON.stringify(notifications))}
function renderNotifications(){const unread=notifications.filter(n=>!n.read).length,badge=$('#notificationBadge');badge.textContent=unread>99?'99+':unread;badge.classList.toggle('hidden',!unread);$('#soundToggle').textContent=soundEnabled?'🔊 Som ativado':'🔇 Ativar som';$('#notificationList').innerHTML=notifications.length?notifications.map(n=>`<button class="notification-item ${n.read?'':'unread'}" data-notification="${esc(n.id)}"><strong>${esc(n.title)}</strong><span>${esc(n.code)} — ${esc(n.text)}</span><small>${new Date(n.created_at).toLocaleString('pt-BR')}</small></button>`).join(''):'<div class="notification-empty">Nenhuma notificação nova.</div>';$$('[data-notification]').forEach(b=>b.onclick=()=>openNotification(b.dataset.notification))}
function openNotification(id){const n=notifications.find(x=>x.id===id);if(!n)return;n.read=true;saveNotifications();renderNotifications();$('#notificationPanel').classList.add('hidden');location.hash=n.type==='idea'?'#/ideias':'#/plano';setTimeout(()=>{const input=n.type==='idea'?$('#ideaSearch'):$('#search');if(input){input.value=n.code;input.dispatchEvent(new Event('input'))}},500)}
function playNotificationSound(){try{const AudioContext=window.AudioContext||window.webkitAudioContext,ctx=new AudioContext(),osc=ctx.createOscillator(),gain=ctx.createGain();osc.connect(gain);gain.connect(ctx.destination);osc.frequency.setValueAtTime(880,ctx.currentTime);gain.gain.setValueAtTime(.08,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.35);osc.start();osc.stop(ctx.currentTime+.35)}catch(_e){}}
$('#notificationBell').onclick=e=>{e.stopPropagation();$('#notificationPanel').classList.toggle('hidden')};$('#notificationPanel').onclick=e=>e.stopPropagation();document.addEventListener('click',()=>$('#notificationPanel').classList.add('hidden'));$('#markAllRead').onclick=()=>{notifications.forEach(n=>n.read=true);saveNotifications();renderNotifications()};$('#soundToggle').onclick=()=>{soundEnabled=!soundEnabled;localStorage.setItem(notificationKey('sound'),soundEnabled?'on':'off');renderNotifications();if(soundEnabled)playNotificationSound()};
['search','filterStatus','filterNucleus','filterSector','filterPriority'].forEach(id=>$('#'+id).addEventListener(id==='search'?'input':'change',renderTable));$('#refreshButton').onclick=()=>loadWorkspace();
$$('#scopeTabs button').forEach(b=>b.onclick=()=>{if(b.disabled)return;if(b.dataset.scope==='all')clearDemandFilters();activeScope=b.dataset.scope;renderTable()});
$$('.view-switch button').forEach(b=>b.onclick=()=>{viewMode=b.dataset.mode;$$('.view-switch button').forEach(x=>x.classList.toggle('active',x===b));renderTable()});
$('#refreshProfiles').onclick=loadProfiles;
(async()=>{if(configured){await loadPublicAssignmentUsers();const {data}=await db.auth.getSession();session=data.session;if(session)await loadProfile();db.auth.onAuthStateChange(async(_e,s)=>{session=s;if(s)await loadProfile();else { stopNotifications(); const frame=$('#kpiModuleFrame'); frame?.removeAttribute('src'); if(frame)frame.hidden=true; if(location.hash==='#/calculadora-leads')route(); }setAuthUI()})}setAuthUI();route()})();

function openLeadsModule() {
  const frame = $('#leadsModuleFrame'), status = $('#leadsModuleStatus');
  if (!session || !profile?.active) {
    frame.removeAttribute('src');
    frame.hidden = true;
    status.textContent = 'Entre com um usuário ativo do portal para abrir a Calculadora de Leads.';
    return;
  }
  status.textContent = '';
  frame.hidden = false;
  if (!frame.hasAttribute('src')) frame.src = 'calculadora-leads-prod/';
}

function openKpiModule() {
  const frame = $('#kpiModuleFrame'), status = $('#kpiModuleStatus');
  if (!session || !profile?.active) {
    status.textContent='Entre com um usuário ativo do portal para consultar os indicadores.';
    frame.hidden=true;
    return;
  }
  status.textContent='';
  frame.hidden=false;
  if (!frame.hasAttribute('src')) frame.src='kpis/?v=20261229-history1';
}
