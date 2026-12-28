const finite = n => typeof n === 'number' && Number.isFinite(n);
export function analyzeDeviation(record, records, year, month) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 0 || month > 11) throw new Error('Competência inválida.');
  let source = record;
  if (year === 2027 && record.targetIndicator2027) source = records.find(k => k.id === record.targetIndicator2027) || record;
  const pair = source.years?.[year]?.[month] || [null,null];
  const target = pair[0];
  let actual = pair[1];
  const numeratorId = { 'MAT-8':'MAT-7', 'MAT-13':'MAT-14', 'MAT-19':'MAT-20' }[source.id];
  if (year === 2027 && numeratorId) {
    const numerator = records.find(k => k.id === numeratorId)?.years?.[year]?.[month]?.[1];
    const denominator = records.find(k => k.id === 'MAT-2')?.years?.[year]?.[month]?.[1];
    actual = finite(numerator) && finite(denominator) && denominator > 0 ? 100*numerator/denominator : null;
  }
  const fingerprint = JSON.stringify([source.id,year,month,target,actual,source.pol||'up',source.tol??10]);
  const facts = {indicatorId:source.id,year,month,target,actual,fingerprint};
  if (!finite(actual)) return {...facts,state:'missing_actual'};
  if (!finite(target)) return {...facts,state:'missing_target'};
  const gap = (source.pol === 'down' ? actual-target : target-actual);
  const epsilon = 1e-9*Math.max(1,Math.abs(target),Math.abs(actual));
  const relative = target === 0 ? null : Math.max(0,gap)/Math.abs(target)*100;
  return {...facts,gap:Math.max(0,gap),relative,state:gap<=epsilon?'on_target':relative!==null&&relative<=(source.tol??10)?'within_tolerance':'off_target'};
}
export function recommendActions(record, facts) {
  if (!['within_tolerance','off_target'].includes(facts.state)) return [];
  const name = (record.name||'').toLocaleLowerCase('pt-BR');
  let actions;
  if (/inadimpl|churn|perda|saídas|cancelamento/.test(name)) actions = [
    ['Revisar os casos que geraram o desvio','Identificar casos, motivos e estágio de atraso ou desligamento no recorte do indicador.','Relação de casos e motivos validada para definir as intervenções.'],
    ['Executar uma rodada de regularização ou retenção','Priorizar casos recuperáveis e registrar contato, retorno e próximo passo no CRM.','Contatos e compromissos registrados para cada caso priorizado.'],
    ['Reavaliar o indicador após as intervenções','Conferir pagamentos, permanência e novos casos antes do próximo fechamento.','Nova apuração comparável que permita avaliar a evolução do desvio.'],
  ];
  else if (/margem|despesa|resultado operacional/.test(name)) actions = [
    ['Conferir os componentes financeiros do desvio','Conciliar receita, deduções e despesas na mesma competência e no mesmo critério da base de cálculo.','Componentes do desvio quantificados e conciliados.'],
    ['Priorizar medidas de receita e eficiência','Comparar preços, mix, repasses e despesas controláveis do serviço com o OBZ antes de propor ajustes.','Plano de medidas com impacto estimado, responsável e prazo.'],
    ['Acompanhar a recuperação da margem ou do resultado','Reapurar após as medidas com o mesmo critério e registrar o efeito observado.','Efeito das medidas demonstrado na apuração seguinte.'],
  ];
  else if (/satisfa|show rate|comparecimento|participa/.test(name)) actions = [
    ['Conferir a cobertura dos dados da iniciativa','Revisar participantes, inscritos, respostas válidas e convites conforme a definição do indicador.','Base de participação e respostas validada por edição.'],
    ['Identificar obstáculos de participação ou experiência','Revisar retornos disponíveis e levantar com a equipe hipóteses que ainda precisam de confirmação.','Problemas documentados e uma melhoria priorizada.'],
    ['Aplicar a melhoria na próxima edição','Definir a intervenção e acompanhar presença, respostas e avaliações da edição seguinte.','Comparação entre edições com a mesma regra de apuração.'],
  ];
  else actions = [
    ['Revisar o funil e a utilização do serviço','Conferir oportunidades, contatos, conversões e entregas disponíveis para o período analisado.','Pontos do funil relacionados ao desvio identificados.'],
    ['Priorizar uma ação de ativação comercial','Selecionar um público elegível, definir abordagem e registrar contatos e oportunidades no CRM.','Ação executada com público, contatos e retornos registrados.'],
    ['Medir o retorno e ajustar a abordagem','Reapurar o indicador no próximo ciclo e comparar a evolução com as ações executadas.','Retorno documentado e decisão sobre continuidade ou ajuste.'],
  ];
  return actions.map(([title,action,expected],index)=>({
    id:globalThis.crypto.randomUUID(),title,action,expected,
    owner:record.owner||'A definir',suggestedDays:[3,7,14][index],
    hypothesis:'A causa do desvio ainda precisa ser confirmada pela equipe com os dados da operação.',
    source:'rules',status:'suggested',fingerprint:facts.fingerprint,context:facts,
  }));
}
