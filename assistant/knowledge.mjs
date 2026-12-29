/** Reviewed procedures, shipped with the application. Never ingest chat replies as policy. */
export const KNOWLEDGE_VERSION='2026-12-29.3';
const portal='https://lucianomaurina-art.github.io/portal-demandas-cdl/';
const article=(id,module,title,terms,steps,notes,implementation)=>({id,module,title,terms,steps,notes,implementation,version:KNOWLEDGE_VERSION,reviewedAt:'2026-12-29',url:portal+'assistant/manual.html#'+id});
export const KNOWLEDGE=[
 article('kpis-lancar','kpis','Lançar o realizado mensal de um indicador',['lanc','realizado','preench','inser','registr','dado','salv','resultado'],[
  'Abra KPIs da CDL → Lançamentos. O painel mostra os indicadores organizados por serviço, com os meses lado a lado.',
  'Confira o Ano. Se desejar, combine os filtros Serviço e Responsável pelo lançamento para ver apenas os indicadores da pessoa e do serviço. Clique diretamente na célula do mês do indicador desejado. Não é preciso abrir uma ficha para cada lançamento.',
  'Na janela de lançamento, informe o Realizado. Para um percentual calculado, informe as bases exibidas: usuários e total de associados, valor em atraso e faturamento, ou custos diretos e faturamento. A Meta permanece visível e não é alterada pelo lançamento.',
  'Use a unidade da ficha. Nos percentuais manuais, 25 significa 25%; nos automáticos, informe os componentes. Aceita vírgula decimal, como 25,50. Zero é um resultado válido; campo vazio significa ausência de lançamento.',
  'Clique em Salvar para voltar ao mesmo lugar no painel, ou em Salvar e próximo indicador para continuar no mesmo mês. Digitar, sair do campo ou pedir análise ao chat não salva o resultado.',
  'Você também pode usar a ficha: Séries e lançamento → preencher Realizado na linha do mês → Salvar série → aguardar Série salva. Os percentuais automáticos abrem Lançar bases em cada mês.'
 ],['Gestores/administradores e o usuário atribuído ao indicador podem editar. Uma competência fechada pode impedir o lançamento, mesmo para um gestor.','Participação na base, inadimplência e margens do portfólio de serviços são calculadas a partir dos componentes. Os demais indicadores mantêm lançamento direto conforme sua definição.','O chat consulta e analisa KPIs; não grava o realizado por mensagem. Uma análise com valores digitados e ainda não salvos é identificada como prévia.'],['kpis/index.html: series(), submit #series, readNumber()','kpis/store.js: save(), canEdit()']),
 article('kpis-responsavel','kpis','Atribuir o responsável pelos lançamentos',['respons','coorden','atribui','usuario'],[
  'Abra a ficha do indicador e a aba Configuração.',
  'Em Coordenador / responsável mensal, selecione a pessoa na lista de usuários ativos do Supabase.',
  'Clique em Salvar cadastro. A pessoa atribuída poderá preencher os resultados mensais desse indicador.'
 ],['A atribuição é feita por gestores ou administradores. A lista usa usuários ativos do portal. Em Lançamentos, o botão Atualizar responsáveis pelo OBZ vincula os 40 indicadores de serviços aos usuários responsáveis pelos respectivos pacotes de 2027. Os estratégicos são definidos por objetivo, separadamente.'],['kpis/index.html: assigneeControl(), submit #config','kpis/store.js: users(), save()']),
 article('kpis-bloqueio','kpis','Campo desabilitado ou competência fechada',['bloque','desabilit','fechada','permiss','nao consigo','cinza'],[
  'Confira se entrou com um usuário interno ativo.',
  'Na Configuração do indicador, confira o Coordenador / responsável mensal. O usuário atribuído, gestores e administradores têm permissão de edição.',
  'Confira Bloqueio de competências e Dia de atualização mensal. Com bloqueio ativo, anos anteriores ficam fechados; no ano corrente, o prazo depende do dia configurado no mês seguinte.',
  'Confira se o indicador é calculado. Nesse caso, preencha os indicadores de origem.',
  'Se precisar corrigir um período fechado, procure o gestor para revisar a configuração. Depois de uma alteração de cadastro, volte à série e confira o período.'
 ],['Não há autorização de desbloqueio pelo chat. O gestor deve revisar a configuração na própria plataforma.','Se aparecer aviso de alteração em outro acesso, copie suas alterações e use Atualizar dados para revisar a versão atual antes de salvar.'],['kpis/index.html: locked(), applyPermissions()','kpis/store.js: canEdit(), save()']),
 article('kpis-calculados','kpis','Indicadores calculados e base de cálculo',['calculado','calculada','penetracao','automatico','base de calculo','formula'],[
  'Abra a ficha e leia Descrição do indicador e Base de cálculo.',
  'Em Lançamentos, clique no mês do percentual. Na ficha, use Lançar bases do mês na aba Séries e lançamento.',
  'Para participação, informe associados usuários do serviço e associados ativos totais da CDL. O percentual usa usuários distintos ÷ associados ativos × 100 na mesma competência. A base total é compartilhada entre os serviços.',
  'Para inadimplência, informe o valor em atraso; o faturamento é reutilizado do indicador de receita do serviço no mês. O cálculo é atraso ÷ faturamento × 100. Para margem, informe custos e despesas diretos; o cálculo é (faturamento − custos diretos) ÷ faturamento × 100.',
  'Confira a prévia e salve. A gravação das bases é conjunta. O resultado do percentual é atualizado no painel, na ficha e nas análises.'
 ],['Sem uma base informada ou com denominador zero, o percentual fica sem apuração; não é convertido em zero. Valores percentuais antigos informados manualmente são preservados até cadastrar os componentes daquela competência.','Não conte operações ou participações como pessoas distintas sem observar a descrição do indicador.'],['kpis/index.html: penetrationSources, calculatedSeries(), monthlyPairs()']),
 article('kpis-analisar','kpis','Analisar um indicador e recomendar ações',['analisar','analise','foco','desvio','recomendacao','acoes'],[
  'Abra o indicador e selecione a competência de interesse.',
  'No Assistente CDL, escolha Consultar e analisar e o Foco da análise: Indicador / janela atual, Um serviço ou Todos os KPIs.',
  'Confira no assistente o indicador, ano, mês e o aviso de prévia, quando houver alterações ainda não salvas. Na série, clicar em um campo de um mês define a competência do foco atual.',
  'Para ações vinculadas, abra Desvios e recomendações, confira a competência e revise as sugestões antes de criar uma demanda com responsável e prazo.'
 ],['Menor é melhor inverte a avaliação de desvio: realizado abaixo da meta não é necessariamente um problema.','Recomendação não é causa comprovada. Ausência de lançamento não equivale a zero.'],['assistant/widget.js: context(), refreshKpiContext()','kpis/index.html: recommendationsPanel()','kpis/recommendation-engine.mjs: analyzeDeviation()']),
 article('kpis-api','kpis','Distinguir lançamento pela tela de integração via API',['api','endpoint','json','http','postman','integracao'],[
  'Para preencher pela tela, abra Lançamentos, clique no mês e use Salvar. A ficha continua oferecendo Séries e lançamento para os indicadores manuais.',
  'Se quer que outro sistema envie os resultados automaticamente, isso é uma integração via API. É preciso definir sistema de origem, indicador, competência, unidade, usuário autorizado e tratamento de conflitos de versão antes de implementar.'
 ],['Esta versão não documenta um endpoint dedicado de importação de realizados. A integração automática exige implementação e documentação próprias.','A gravação atual usa o Supabase com autenticação, permissões por indicador e controle de versão. Uma chave de IA não é autorização para gravar KPIs. Nunca forneça chave de serviço ao navegador.','Você quer lançar pela tela ou conectar outro sistema? São fluxos diferentes; KPI é o indicador e API é a integração entre sistemas.'],['kpis/store.js: save()','supabase/migrations/20261228160000_kpi_module.sql']),
 article('demandas-criar','demandas','Registrar e acompanhar uma demanda',['registrar','criar','lancar','preencher','demanda'],[
  'Abra Demandas ou Nova demanda.',
  'Informe solicitante, núcleo solicitante, setor de destino e um responsável ativo desse setor.',
  'Preencha descrição, resultado esperado, prazo necessário e prioridade. Revise e clique em Enviar demanda.',
  'Acompanhe a execução em Plano de ação. O protocolo aparece após a confirmação do registro.'
 ],['A criação assistida prepara os campos para revisão; preencher pelo chat não envia a demanda.'],['index.html: #demandForm','app.js: submit #demandForm','assistant/portal-adapter.js: begin(), applyDraft()']),
 article('ideias-criar','ideias','Registrar uma ideia',['registrar','criar','ideia','preencher'],[
  'Abra Ideias e Inovação ou Cadastrar ideia.',
  'Informe origem, tema, título, problema ou oportunidade, descrição da proposta, público beneficiado e benefício esperado.',
  'Revise e envie pelo formulário. Acompanhe no Banco de ideias.'
 ],['O assistente prepara o formulário; avaliações e conversão em projeto seguem as permissões e o fluxo de gestão.'],['index.html: #ideaForm','ideas.js','assistant/portal-adapter.js']),
 article('compras-criar','compras','Registrar uma solicitação de compra',['registrar','criar','solicitacao','compra','preencher'],[
  'Abra Compras e Serviços e Nova solicitação.',
  'Informe título, quem solicita, motivo da necessidade e tipo de aquisição.',
  'Inclua os itens: descrição, quantidade, unidade, data necessária e centro de serviço ou apoio. Revise valor estimado e vínculo ao pacote e à rubrica do OBZ, quando disponíveis.',
  'Confira os campos e clique em Registrar solicitação. Acompanhe a solicitação no quadro de compras.'
 ],['O assistente pode preparar os campos; a confirmação final é feita no formulário.','Cotação, análise, aprovação, ordem e recebimento têm etapas e permissões próprias. Não invente aprovação, saldo disponível ou dispensa de requisitos.'],['compras/index.html: formulário de nova solicitação','assistant/portal-adapter.js: assistantPurchaseFrame()']),
 article('obz-analisar','obz','Preparar a análise de uma rubrica do OBZ',['rubrica','orcamento','pacote','justificativa','alternativa','preencher'],[
  'Abra o OBZ 2027 e Pacotes de decisão.',
  'Selecione o centro de custo e a rubrica que deseja revisar.',
  'Revise descrição, justificativa, alternativa e os valores dos 12 meses. Salve no editor do orçamento e depois tramite o pacote conforme seu acesso.'
 ],['Na criação assistida, o chat prepara somente justificativa e alternativa da rubrica selecionada. Não altera valores mensais nem cria rubricas pelo chat.','Planejado no OBZ não equivale a realizado, saldo financeiro ou aprovação de compra.'],['cdl-obz-2027-homologacao/index.html','cdl-obz-2027-homologacao/assistant-adapter.js']),
 article('portal-orientacao','todos','Como o assistente usa as informações da plataforma',['ajuda','usar','comecar'],[
  'Escolha o módulo e a finalidade: Como usar, Consultar e analisar ou Criar ou preparar.',
  'Como usar consulta os procedimentos versionados da plataforma. Consultar e analisar lê os registros autorizados no Supabase.',
  'Criar ou preparar preenche rascunhos dos formulários compatíveis. Confira os campos antes da confirmação final no módulo.'
 ],['A conversa deste assistente não recebe automaticamente o histórico de construção do portal no ChatGPT nem o código completo do projeto.','O contexto da tela, os registros autorizados e o manual são enviados de forma explícita. O histórico recente é contexto de conversa; não é fonte oficial para metas, permissões ou procedimentos.'],['assistant/widget.js','supabase/functions/portal-assistant/index.ts'])
];
const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function knowledgeFor(module,question,limit=3){
 const q=normalize(question),explicitApi=/\b(api|endpoint|json|http|postman)\b|integracao/.test(q);
 const inferred=module==='todos'&&/\bkpis?\b|indicador|realizado/.test(q)?'kpis':module;
 const pool=KNOWLEDGE.filter(x=>x.module===inferred);
 if(!pool.length)return [KNOWLEDGE.find(x=>x.id==='portal-orientacao')];
 const ranked=pool.map((a,i)=>({a,i,score:a.id==='kpis-api'?(explicitApi?100:-1):a.terms.reduce((n,term)=>n+(q.includes(term)?1:0),0)})).filter(x=>x.score>=0).sort((a,b)=>b.score-a.score||a.i-b.i).slice(0,limit);
 const matched=ranked.filter(x=>x.score>0);
 return (matched.length?matched:(!q||/^(como (usar|comecar)( este modulo| o modulo)?\??|ajuda|como funciona\??)$/.test(q)?ranked.slice(0,1):[])).map(x=>x.a);
}
export function formatHelp(articles,context=null){
 const a=articles[0];if(!a)return 'Não encontrei um procedimento revisado para essa dúvida neste módulo. Informe a tela e a etapa que deseja executar; o gestor pode validar e incluir a orientação na base.';
 const heading=context?.name?'Indicador aberto: '+context.name+' · '+(context.month+1)+'/'+context.year+'\n\n':'';
 const permission=context?.canEdit===false?'\n\nSeu acesso atual é de consulta neste indicador. Peça ao gestor para revisar a atribuição do responsável.':'';
 return heading+a.title+'\n\n'+a.steps.map((s,i)=>(i+1)+'. '+s).join('\n')+'\n\n'+a.notes.join('\n')+permission;
}
export const HELP=Object.fromEntries(['demandas','ideias','compras','obz','kpis','todos'].map(module=>[module,formatHelp(knowledgeFor(module,''))]));
export function manualSources(articles){return articles.map(a=>({id:'manual:'+a.id,module:a.module,title:a.title,url:a.url,data:{version:a.version,reviewedAt:a.reviewedAt,steps:a.steps,notes:a.notes}}))}
export function isUsageQuestion(question){const q=normalize(question);return /\b(como|onde)\b|passo a passo|instru[cç]/.test(q)&&/lanc|preench|registr|cadastr|salvar|editar|atribui|bloque|usar|\bapi\b|integra/.test(q)}
