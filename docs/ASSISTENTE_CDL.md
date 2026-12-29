# Assistente CDL

O botão Assistente CDL está no portal e no OBZ. A conversa abre em um painel lateral no computador e em um painel inferior em telas menores, mantendo o formulário acessível. O widget é compartilhado pelo endereço do portal; cada página fornece um adaptador para sua sessão e seus formulários.

## Funções

- Como usar: orientação local sem custo de API. Com sessão e chave disponíveis, respostas contextualizadas pelo manual do portal.
- Consultar e analisar: consulta ao Supabase sob o JWT do próprio usuário, fontes verificadas e resumos calculados no servidor. Sem chave, apresenta os resumos diretos.
- Criar ou preparar: abre o formulário existente e preenche diretamente os campos. Mensagens seguintes corrigem apenas os campos solicitados. O histórico curto da conversa e os valores atuais do formulário são enviados para contextualizar cada ajuste. No OBZ, prepara justificativa e alternativa de uma rubrica selecionada. Não aprova, não grava registros operacionais e não altera metas ou valores automaticamente.

A gravação ocorre no envio/salvamento do formulário normal. O assistente nunca chama requestSubmit, submit ou clique de envio. O botão Conferir e finalizar direciona para os campos pendentes ou para o botão de envio do módulo. Campos preparados pela IA ficam destacados; alterações manuais feitas durante uma resposta são preservadas. A conversa permanece ao minimizar e é limpa ao encerrar a sessão ou finalizar o formulário. Nova tarefa limpa a conversa e mantém os campos existentes. Os registros de uso em portal_assistant_runs guardam usuário, pergunta, proposta, fontes, modelo, tokens e abertura no formulário. O horário de abertura não equivale a comprovação de salvamento. Os módulos mantêm seus fluxos e históricos de gravação.

## Dados e limites

- O quadro de compras consultado é purchase_portal_states, utilizado pelo módulo principal. A triagem antiga é um fluxo distinto.
- Demandas, ideias e compras representam a situação atual. Exercício e mês se aplicam a OBZ e KPIs; os demais recortes podem exigir dados adicionais.
- OBZ apresenta soma bruta dos pacotes autorizados, que pode incluir repasses internos. Não é saldo disponível, pagamento realizado ou consolidado ajustado.
- KPIs usam o mesmo cálculo de desvios da funcionalidade de recomendações. Sem mês selecionado, usam o mês corrente no ano escolhido.
- A leitura tabular limita-se a 5.000 registros por tabela, com indicação de amostra incompleta. O provedor recebe no máximo 24 registros detalhados, escolhidos pela relevância textual, além dos resumos. Consultas exaustivas e relações causais não devem ser presumidas a partir dessa janela.
- Consultas ao provedor: 30 por usuário/dia no assistente geral. Resumos sem chave: 100 por usuário/dia. O limite do analisador específico de KPIs é separado. Esses limites são de requisições, não um teto financeiro global.
- Dados de fornecedores e contatos não são incluídos na seleção do assistente. Textos de registros e a pergunta podem conter informações inseridas pelos usuários.

## Configuração

A função portal-assistant usa OPENAI_API_KEY dos Secrets do Supabase. PORTAL_AI_MODEL substitui o modelo geral; na ausência dele usa KPI_AI_MODEL e depois gpt-4.1-mini. A chamada ao provedor usa store:false. A chave não vai ao navegador.

A Edge Function valida JWT e perfil ativo internamente; verify_jwt fica false para compatibilidade com as chaves publicáveis usadas no projeto. Nenhuma consulta operacional usa service_role.

## Verificação

- node --test tests/*.test.mjs (inclui correção incremental, preservação de edição manual e filtragem do histórico)
- npx deno test --allow-read --allow-write --allow-env tests/assistant-edge.test.ts
- Conferir o widget no portal e no OBZ, incluindo descarte, revisão no formulário e encerramento de sessão.

Os testes da Edge Function usam um banco e um provedor simulados e não consomem créditos nem criam registros operacionais. Os testes SQL de permissão e cota devem ser feitos em transação com rollback.

No módulo de compras, o assistente preenche o cabeçalho e o primeiro item. Para pedidos com vários itens, deve indicar a necessidade de completar os demais no formulário. A seleção de responsável de uma demanda usa a lista de responsáveis ativos e valida a correspondência com o setor.

## Preenchimento por campos dentro do assistente

Em Criar ou preparar, a conversa apresenta campos próprios para os dados pendentes. Os tipos, opções, limites e valores iniciais vêm dos controles reais do módulo. Datas usam calendário; quantidades usam campos numéricos; listas reutilizam as opções do formulário.

O botão Aplicar dados preenchidos transfere somente as alterações digitadas para o formulário aberto, sem chamada adicional ao modelo e sem envio do registro. É possível aplicar parte dos dados e completar os demais depois. Revisar dados já preenchidos e opcionais permite corrigir informações que já constam no formulário. Campos de outros itens que ainda não estão mapeados continuam indicados para conferência no módulo.

O responsável por demanda acompanha o setor selecionado. A transferência confere a identidade do formulário e preserva alterações manuais feitas desde o início da edição. O texto completo da IA fica recolhido em Ver orientação completa; os campos são a interação principal na criação. O envio e a aprovação continuam nos controles normais da plataforma.
