# Plano do Garden

Atualizado em 28/11/2026. Decisões do Nathan marcadas como **decidido**.

## Objetivo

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

| Fase        | Entrega                                                                                                            |
| ----------- | ------------------------------------------------------------------------------------------------------------------ |
| 0a (pronta) | kanban com etapas, ficha, descarte com motivo, histórico, modo de demonstração                                     |
| 0b          | Supabase, login, API REST com chave por agente, MCP por HTTP, importação do Obsidian por envio de arquivo, números |
| 1           | WhatsApp dentro do Garden: receber, responder, tempo real, número próprio                                          |
| 2           | IA SDR (Claude) respondendo quem escreve                                                                           |
| 3           | Cadência automática com limites, horário útil, aprovação diária, saúde do número, SAIR                             |
| 4           | Painel comercial com filtro de datas igual ao da Meta                                                              |
| 5           | Ferramentas novas no MCP                                                                                           |

## Pendências do Nathan

1. Criar o projeto Supabase (passo a passo na conversa) quando a fase 0b começar.
2. Arquivos do Obsidian: `Sobre a MIDIE.md`, `Pipeline.md`, `Métricas da agência.md`,
   `Preço e pacotes.md`.
3. Decidir o WhatsApp 1 sem opt-in (seção acima).
