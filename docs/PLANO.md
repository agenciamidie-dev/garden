# Plano do Garden

Atualizado em 28/11/2026. Decisões do Nathan marcadas como **decidido**.

## Para retomar numa conversa nova (estado em 08/12/2026)

Leia `CLAUDE.md`, `docs/MANUTENCAO.md` e este arquivo. Resumo do que já existe:

- **No ar:** https://garden.agenciamidie.com (Vercel, projeto `garden`; Supabase `zvywveeojxtibovutyro`,
  São Paulo). Login do Nathan criado. Branch de trabalho: `claude/practical-albattani-mn27st`.
- **Telas:** Dashboard, Outbound (Lista, cadência, Descartado), Comercial (Novo lead até Fechado e
  Perdido, com botão "Novo lead" manual), E-mails (aprovar rascunhos e respostas), Configurações
  (modelos de e-mail em rotação).
- **E-mail:** caixa `contato@agenciamidie.com` (Titan grátis, acesso de terceiros ativado). Limite que
  sobe sozinho: 15, 25, 35 e 50 por dia a partir de 28/11. Modelos ativos do E-mail 1: "Crescimento da
  rede", "O segmento" e "Pergunta sobre a rede", com `{{link_whatsapp}}` para o WhatsApp de trabalho
  (17 99254-8558). E-mail 2 ainda sem modelo.
- **Agentes:** todos parados desde 08/12/2026, por decisão do Nathan (gasto de tokens). A chave
  "Agentes MIDIE" está desligada no banco (`agentes.ativo = false`), então o Garden recusa qualquer
  agente; o painel segue no ar. Antes eram Frank e Chico (criavam redes, 25 por dia) e Justin
  (rascunhos com `modelo: "rotacao"`). Para religar: `ativo = true` na tabela `agentes` e conferir
  os nomes em `src/lib/domain/agentes-liberados.ts` (lá só o Frank, mudança ainda não publicada).
- **WhatsApp:** sem API, por decisão do Nathan (funil gratuito). Plano: número de prospecção no
  WhatsApp Business do tablet e tela "WhatsApp do dia" com mensagem pronta e clique humano. Ainda não
  feito; o número ainda não foi comprado.
- **Publicar:** a Vercel publica produção pela branch `main`, que ainda não existe. Hoje a publicação é
  feita pela API da Vercel a partir da branch de trabalho. Para publicar sozinho a cada push, crie a
  `main` a partir da branch de trabalho (com o OK do Nathan).
- **Pendências:** campo `ultimo_uso_em` da chave dos agentes não é gravado (o update roda sem `await`
  e a função termina antes); contador de chamadas por agente; modelos do E-mail 2; decidir se Frank e
  Chico fazem o mesmo trabalho; trocar a senha do e-mail (passou pelo chat).

## Objetivo

**Desde 14/12/2026 o Garden é a central do Nathan**, dividida em módulos. A tela inicial é o menu de
módulos; o CRM abaixo é o primeiro. Os próximos módulos ainda não foram definidos.

CRM de prospecção ativa da MIDIE para franqueadoras (fee de R$ 1.500 + R$ 3.500 em Meta Ads por
mês). Um agente de IA por etapa do processo. O Nathan acompanha e assume pela tela.

## Decisões

- **Decidido:** roda na nuvem desde o início (Next.js na Vercel + Supabase, igual ao MIDIE360).
  Sem SQLite.
- **Decidido:** colunas do kanban: Lista, E-mail 1, WhatsApp 1, Ligação, E-mail 2, WhatsApp 2,
  Reunião marcada, Diagnóstico feito, Proposta enviada, Negociação, Fechado, Descartado.
- **Decidido:** cadência de cinco toques: e-mail, WhatsApp, ligação do Nathan, e-mail, WhatsApp.
  Sem fechamento, o lead é descartado.
- Banco recomendado: Supabase Pro na região São Paulo, pelo backup diário.

## Agentes

| Agente                | Etapa                                   | Estado  |
| --------------------- | --------------------------------------- | ------- |
| Frank, o Prospectador | cria 10 leads por dia em Lista, às 7h30 | existe  |
| Agente de e-mail      | E-mail 1 e E-mail 2                     | a criar |
| Agente de WhatsApp    | WhatsApp 1 e WhatsApp 2                 | a criar |
| Nathan                | Ligação                                 | manual  |
| Propostas, onboarding | do funil em diante                      | a criar |

## Ponto de atenção: WhatsApp 1

A política da Meta só permite mensagem iniciada pela empresa para quem deu o número **e** o
opt-in para a MIDIE. Telefone tirado do site da rede não é opt-in. Desde outubro de 2025, o
limite de mensagens é do portfólio empresarial, então um bloqueio pode atingir os outros números
do mesmo portfólio.

Proposta: o E-mail 1 leva um link wa.me com frase pronta. Quem clicar e escrever abre a conversa
e dá o opt-in. O WhatsApp 1 automático sai só para quem tem opt-in. Para os outros, o toque vira
tarefa manual ou é pulado. Aguarda decisão do Nathan.

## Fases

| Fase        | Entrega                                                                                                        |
| ----------- | -------------------------------------------------------------------------------------------------------------- |
| 0a (pronta) | kanban com etapas, ficha, descarte com motivo, histórico                                                       |
| 0b          | Supabase e login (prontos); falta API REST com chave por agente, MCP por HTTP, importação do Obsidian, números |
| 1           | WhatsApp dentro do Garden: receber, responder, tempo real, número próprio                                      |
| 2           | IA SDR (Claude) respondendo quem escreve                                                                       |
| 3           | Cadência automática com limites, horário útil, aprovação diária, saúde do número, SAIR                         |
| 4           | Painel comercial com filtro de datas igual ao da Meta                                                          |
| 5           | Ferramentas novas no MCP                                                                                       |

## Pendências do Nathan

1. Fazer o primeiro acesso em https://garden.agenciamidie.com (publicado e testado).
2. Arquivos do Obsidian: `Sobre a MIDIE.md`, `Pipeline.md`, `Métricas da agência.md`,
   `Preço e pacotes.md`.
3. Decidir o WhatsApp 1 sem opt-in (seção acima).
