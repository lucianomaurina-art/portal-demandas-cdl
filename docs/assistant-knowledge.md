# Base de orientação do Assistente CDL

## Problema corrigido

O antigo `HELP.kpis` apenas dizia para consultar o indicador. Não continha a aba Séries e lançamento, a coluna Realizado nem a confirmação Salvar série. O modelo recebia esse resumo como manual e respondia que não existia um procedimento. A correção é no conhecimento fornecido, não em acrescentar mensagens à memória do modelo.

## Arquitetura atual

| Camada | Fonte de verdade | Uso |
|---|---|---|
| Procedimentos | `assistant/knowledge.mjs`, versionado no Git | Passos revisados, exceções, fontes de implementação e data de revisão; também renderiza `assistant/manual.html` |
| Contexto da interface | adaptadores e contexto exportado pelo módulo | Módulo, indicador, competência, serviço e valores não salvos; não concede permissões |
| Dados de negócio | Supabase pelo cliente autenticado | Descrição, base de cálculo, metas, realizados e relacionamentos autorizados; reconsultados, não memorizados como verdade permanente |
| Permissões | perfil ativo, atribuição real e RLS no banco | Autoriza leitura e escrita. O modelo não concede ou amplia acesso |
| Conversa recente | últimas seis mensagens, com limites | Resolve referências e ajustes do pedido; não substitui procedimentos ou dados oficiais |
| Execução | adaptadores e formulários do módulo | Rascunhos permitidos, revisão e confirmação; o chat não grava realizado de KPI |
| Rastreabilidade | `portal_assistant_runs` | Manual: versão e IDs dos procedimentos, sem tokens do modelo. Análise: fontes e uso do modelo |

`knowledgeFor()` recupera até três procedimentos do módulo por intenção. Perguntas explícitas de API têm procedimento próprio, sem inventar um endpoint de importação. Perguntas de uso em Como usar, ou reconhecidas em Consultar e analisar, recebem o primeiro procedimento formatado diretamente, sem inferência de passos pelo modelo. As demais análises recebem os procedimentos recuperados junto com as evidências de negócio.

Não há indexação automática do código inteiro, armazenamento vetorial, memória persistente entre conversas ou aprendizado a partir das respostas do chat. O histórico do projeto no ChatGPT não é enviado automaticamente à API. Essas ausências são deliberadas: código completo não é um manual de uso e respostas anteriores não são política oficial.

## Atualização do conhecimento

1. Ao alterar fluxo, campo, botão, permissão ou exceção, revisar o artigo correspondente na mesma mudança.
2. Conferir os passos na tela/código e registrar o ponto de implementação em `implementation`.
3. Alterar `KNOWLEDGE_VERSION`, `reviewedAt` e os identificadores de cache dos recursos afetados.
4. Atualizar testes de contrato: rótulos reais, persistência, permissões e distinção entre KPI manual e calculado.
5. Executar os testes Node e os testes Deno das Edge Functions; revisar também o comportamento da interface.
6. Publicar a função com `core.mjs`, `knowledge.mjs`, `kpi-scope.mjs` e `engine.mjs`, além do frontend. Atualizar o carregador do OBZ se a versão do widget mudar.
7. Validar uma pergunta de uso no portal publicado e suas fontes. Mudanças de instrução não alteram os dados dos indicadores.

## Evolução quando o acervo crescer

Documentos aprovados da CDL podem entrar em uma coleção separada com módulo, responsável, versão, vigência, status de aprovação e nível de acesso. Somente então convém adicionar busca textual/vetorial por trechos. A recuperação deve filtrar permissões e vigência antes de enviar trechos ao modelo. Cada resposta deve citar documento e versão. Procedimentos de tela continuam vinculados à versão do software; valores e permissões continuam consultados no banco.

Memória persistente, se necessária, deve guardar somente preferências explícitas e confirmações aprovadas, com autoria, edição e exclusão. Não deve guardar metas financeiras, permissões ou respostas geradas como se fossem fatos atuais.

## Lançamento rápido e percentuais (2026-12-29.2)

A tela inicial de KPIs é Lançamentos. Cada célula indicador/mês abre uma janela com realizado ou componentes. Salvar retorna à posição do painel; Salvar e próximo indicador mantém a competência e segue a ordem da lista. A função SQL `save_kpi_entries` grava até três origens em uma transação, com RLS, versão esperada, bloqueios de competência e auditoria. Metas e responsáveis não são alterados por essa função.

`kpis/calculations.mjs` é a fonte compartilhada dos cálculos: participação por associados usuários/total; inadimplência por valor atrasado/faturamento mensal; margem por (faturamento − custos diretos)/faturamento. O faturamento é lido do indicador de receita do serviço. Dados ausentes e denominadores não positivos não geram percentual. Percentuais manuais históricos são preservados até adoção dos componentes na competência. Outras taxas mantêm seus critérios atuais.

A função de cálculos deve acompanhar o deploy das funções de análise; prévias com `liveEntries` nunca gravam bases. O manual precisa ser revisto junto da interface, usando a versão 2026-12-29.2.
