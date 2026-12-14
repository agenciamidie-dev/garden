# Guia de manutenção do Garden

Como o sistema funciona hoje e onde mexer em cada coisa. Atualizado em 28/11/2026.

Armadilhas do Supabase já conhecidas no MIDIE360 valem aqui: consulta devolve no máximo 1.000
linhas sem erro (use `buscarTodas`) e `.in()` com muitos ids estoura a URL (use `emLotes`).

## 1. O que existe

| Parte                                 | Onde                                                                                        |
| ------------------------------------- | ------------------------------------------------------------------------------------------- |
| Login e primeiro acesso               | `src/app/login/` (`actions.ts` tem a regra do primeiro acesso)                              |
| Exigir login em toda tela             | `middleware.ts` + `src/lib/supabase/middleware.ts`                                          |
| Tela de módulos (página inicial)      | `src/app/page.tsx` + lista em `src/lib/modulos.ts`                                          |
| Moldura (menu lateral + conteúdo)     | `src/components/moldura.tsx`, `src/components/menu-lateral.tsx`, `src/app/(app)/layout.tsx` |
| Dashboard                             | `src/app/(app)/dashboard/` + `src/lib/domain/dashboard.ts` (com testes)                     |
| Outbound (kanban)                     | `src/app/(app)/outbound/quadro.tsx`                                                         |
| Mover lead e ler histórico (servidor) | `src/app/(app)/outbound/actions.ts`                                                         |
| Janela de descarte                    | `src/app/(app)/outbound/dialogo-descarte.tsx`                                               |
| Ficha do lead (gaveta)                | `src/app/(app)/outbound/ficha-lead.tsx`                                                     |
| Etapas, blocos e regras de mudança    | `src/lib/domain/etapas.ts` (com testes)                                                     |
| Lead, aplicação da mudança, wa.me     | `src/lib/domain/leads.ts` (com testes)                                                      |
| Regra de não duplicar                 | `src/lib/domain/duplicados.ts` (com testes) e índices únicos no banco                       |
| Linha do banco para Lead              | `src/lib/leads/mapa.ts` (com testes)                                                        |
| Clientes do Supabase                  | `src/lib/supabase/` (`server.ts`, `admin.ts`, `paginar.ts`)                                 |
| Banco (tabelas, gatilhos, RLS)        | `supabase/migrations/`                                                                      |

## 2. Banco de dados (Supabase)

- Projeto `Garden` (`zvywveeojxtibovutyro`), região São Paulo (`sa-east-1`).
- Tabelas: `leads`, `lead_etapas_historico`, `atividades`, `funis`, `agentes`.
- **Histórico por gatilho:** toda mudança de etapa grava uma linha em `lead_etapas_historico`,
  venha da tela, da API ou de agente. Quem moveu vem de `leads.etapa_alterada_por`; nulo quer
  dizer regra automática.
- **Não duplicar:** `dominio_normalizado` e `rede_normalizada` são colunas calculadas pelo banco,
  com índice único.
- **Não contatar:** uma regra (`check`) do banco impede lead `nao_contatar` na Lista ou na
  cadência, mesmo que alguém grave direto.
- **Permissões:** projeto novo do Supabase não libera tabela para a API sozinho. Toda tabela nova
  precisa de `grant` para `authenticated` (ver `20261128130000_permissoes.sql`), senão a tela fica
  vazia sem erro.
- **Cadastro aberto desligado** (`disable_signup`). Contas só pelo primeiro acesso ou pelo painel
  do Supabase. Como qualquer conta logada vê todos os leads, nunca religue.
- Migrações novas: crie um arquivo novo em `supabase/migrations/`; nunca edite um já aplicado.

## 3. Login

- E-mail e senha. Toda tela exige login (`middleware.ts`).
- **Primeiro acesso:** cria a conta só se o e-mail for o de `GARDEN_EMAIL_DONO` e ainda não
  existir nenhuma conta. Depois disso, a opção sempre recusa.

## 4. Variáveis de ambiente

| Variável                        | Para quê                                                 |
| ------------------------------- | -------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | endereço do projeto                                      |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | chave pública (pode ir para o navegador; a RLS protege)  |
| `SUPABASE_SERVICE_ROLE_KEY`     | chave de serviço; **só servidor**, passa por cima da RLS |
| `GARDEN_EMAIL_DONO`             | e-mail que pode fazer o primeiro acesso                  |

Localmente ficam em `.env.local`, que o git ignora. Na Vercel, em Settings, Environment Variables.

**Ambiente de nuvem do Claude:** o Node daqui só alcança o Supabase pelo proxy. Rode com
`NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt pnpm dev`. Na Vercel não precisa.

## Tela sempre em dia (tempo real)

Dois caminhos ao mesmo tempo, de propósito (mesma solução do MIDIE360):

1. **Supabase Realtime** (`src/lib/supabase/use-realtime.ts`): o caminho rápido (cerca de 1,5 s).
   Reconecta sozinho, reaplica o token e, a cada minuto, recarrega a página do servidor como
   conferência.
2. **Busca de novidades** (`src/lib/leads/use-leads-ao-vivo.ts`): pergunta ao banco o que mudou
   desde o último `atualizado_em`, a cada 3 s com a aba à vista e 15 s escondida. É o caminho
   garantido (testado com o tempo real bloqueado: cerca de 3 s).

As duas usam o token lido do cookie (`src/lib/supabase/token.ts`), não o login do supabase-js no
navegador, que às vezes trava depois de a aba ficar escondida. `/api/sessao` renova o token.
O Dashboard usa só o tempo real e pede os números de novo ao servidor (`ao-vivo.tsx`).
A tabela `leads` já está na publicação `supabase_realtime` (migração inicial).

## API e MCP dos agentes

- Rotas em `src/app/api/leads/` (REST) e `src/app/api/mcp/route.ts` (MCP por HTTP, JSON-RPC feito à
  mão, sem estado). As duas chamam `src/lib/api/servico-leads.ts`: a regra é uma só.
- Validação do que o agente manda: `src/lib/domain/entrada-lead.ts` (com testes). Campo desconhecido
  vira erro, para o agente não achar que gravou algo ignorado.
- Chaves: `src/lib/api/agentes.ts`. Só o hash SHA-256 fica no banco (`agentes.chave_hash`).
  `?chave=` no endereço existe só para o Claude Desktop, que não deixa configurar cabeçalho.
- Não duplicar: o serviço procura antes (para devolver o existente com `duplicado: true`) e o índice
  único do banco segura duas gravações ao mesmo tempo (erro 23505 vira `duplicado: true`).
- O `middleware.ts` não passa por `/api/`: lá quem protege é a chave do agente.
- Uma chave só para todos os agentes ("Agentes MIDIE"), por decisão do Nathan. Cada agente diz o
  próprio nome em `?agente=` ou `x-agente` (`lerApelido`), e esse nome vai para o histórico.
  Trocar a chave desliga todos os agentes de uma vez; todos têm as mesmas permissões.
- **Desde 08/12/2026 a chave está desligada** (`agentes.ativo = false`): nenhum agente entra.
  O painel funciona normalmente. Para religar, volte `ativo` para `true` na tabela `agentes`.
- Só os agentes de `src/lib/domain/agentes-liberados.ts` passam (hoje só o Frank, decisão do Nathan
  em 08/12/2026). Os outros, e quem não diz o nome, recebem 403 "Agente pausado". Para religar,
  acrescente o nome lá. A trava não para o agente: a tarefa dele no Claude precisa ser pausada,
  senão ele segue rodando e gastando tokens.

## E-mail (Titan)

- **Limite que sobe sozinho** (aquecimento do domínio): `MAIL_RAMPA=15,25,35,50` e
  `MAIL_RAMPA_INICIO=2026-11-28` sobem um degrau por semana (`limiteDaRampa`, com testes). Sem
  eles, vale `MAIL_DAILY_LIMIT`. Teto de 100 (Titan grátis). Para mudar, edite as variáveis na Vercel e
  publique de novo.
- Caixa `contato@agenciamidie.com`. Variáveis na Vercel: `SMTP_HOST`, `SMTP_PORT`, `IMAP_HOST`,
  `IMAP_PORT`, `MAIL_USER`, `MAIL_FROM_NAME`, `MAIL_DAILY_LIMIT` e `MAIL_PASS` (segredo, posto pelo Nathan).
- Regras sem rede em `src/lib/domain/email.ts` (com testes): destino do lead, limite no dia de Brasília,
  rodapé, pedido para sair (ignora o texto citado) e ligação da resposta ao lead (In-Reply-To,
  References, remetente; remetente de mais de um lead fica sem lead).
- `ler_respostas` só guarda o que é resposta de um lead: a caixa contato@ recebe de tudo (newsletter,
  aviso do Titan, clientes) e isso fica só no Titan. Resposta automática (férias) entra no histórico,
  mas não vale como pedido para sair (`ehAutomatica`).
- Conversa com o Titan em `src/lib/email/conexao.ts` (nodemailer, imapflow, mailparser). O e-mail é
  montado uma vez e o mesmo texto é enviado e guardado na pasta Enviados.
- Fluxo em `src/lib/email/servico-email.ts`: confere o lead, reserva a vaga do limite no banco
  (`reservar_envio_email`, travada, conta "enviando" e "enviado"), envia, e só então marca enviado,
  registra `email_enviado` e move Lista para E-mail 1. SMTP com erro vira "falhou", devolve a vaga e não
  registra nada.
- Tabela `emails` (migração `20261128140000_emails.sql`). Respostas não duplicam (Message-ID único).
- Tela `src/app/(app)/emails/` (Para aprovar, Respostas) e seção na ficha (`emails-do-lead.tsx`).
- O Claude da nuvem não alcança o Titan: teste de conexão só pelo `status_email` no Garden publicado.
  Localmente, dá para testar o envio com um SMTP falso (porta 2525).
- Leitura automática de hora em hora: ainda não (decisão do Nathan: depois de validar o envio).

## Modelos de e-mail em rotação (Configurações, E-mails)

- Tabela `modelos_email` (migração `20261128160000_modelos_email.sql`): nome, toque (`email_1` ou
  `email_2`), assunto, corpo, ativo. **No máximo 3 ativos por toque**, conferido por gatilho no banco.
- Regras sem banco em `src/lib/domain/modelos.ts` (com testes): variáveis (`{{decisor}}`,
  `{{primeiro_nome}}`, `{{rede}}`, `{{segmento}}`, `{{cidade}}`, `{{uf}}`, `{{unidades}}`), toque do
  lead (primeiro e-mail é o E-mail 1, os seguintes o E-mail 2), próximo da rotação (o ativo menos
  usado; empate fica com o mais antigo) e estatísticas.
- `{{link_whatsapp}}`: link wa.me para o WhatsApp comercial (variável `WHATSAPP_COMERCIAL` na Vercel),
  com a mensagem "Oi! Sou da {rede} e gostaria de gerar mais leads qualificados para minha empresa."
- Se o modelo usa um dado que o lead não tem (unidades, segmento, cidade, UF, link), a rotação pula
  para outro modelo (`dadosQueFaltam`). Decisor vazio não impede: o texto vira "Olá!".
- `enviar_email` com `modelo: "rotacao"` (ou o id) preenche o texto do modelo com os dados do lead.
  Assunto e corpo próprios substituem o texto, mas o envio conta para o modelo.
- O segundo e-mail leva o cartão de E-mail 1, WhatsApp 1 ou Ligação para E-mail 2.
- Cada e-mail guarda `modelo_id` e `toque`; cada resposta guarda `responde_a` (o e-mail respondido,
  pelo Message-ID, ou o último enviado ao lead quando a ligação é pelo remetente).
- Estatísticas (`estatisticas_modelos`, tela Configurações): enviados, respondidos, taxa, viraram
  lead (o lead está no Comercial) e pediram saída. Serviço em `src/lib/email/servico-modelos.ts`.

## Lead cadastrado à mão

Botão "Novo lead" no Comercial (`src/app/(app)/outbound/novo-lead.tsx`, ação `criarLeadManual`): para
quem entrou em contato com a MIDIE. Entra direto em Novo lead, com a observação no histórico. Usa a
mesma regra de não duplicar; se a rede já existir, mostra onde está e oferece trazer para Novo lead.

## Menu e telas

- **O Garden é uma central de módulos** (decisão do Nathan, 14/12/2026). O CRM é o primeiro módulo.
  A tela inicial (`/`, `src/app/page.tsx`) mostra um cartão por módulo, lido de `MODULOS` em
  `src/lib/modulos.ts`, sem menu lateral. Depois do login, quem entra cai nela. Módulo novo: faça as
  telas e acrescente um item em `MODULOS`.
- Menu lateral do CRM (igual ao MIDIE360): Módulos (volta para `/`), e na seção CRM: Dashboard,
  Outbound, Comercial, E-mails e Configurações. Para pôr um
  item novo, mexa em `ITENS` (`src/components/menu-lateral.tsx`). Toda tela dentro de `src/app/(app)/`
  já exige login pelo layout.
- `/pipeline` (endereço antigo) leva ao Outbound.
- Tema claro/escuro: botão no menu, salvo no navegador (`garden:tema`); sem escolha, segue o aparelho.
- **Prospect x lead (decisão do Nathan):** quem está no Outbound é prospect (não demonstrou
  interesse). Vira **lead** quem entra no Comercial, a partir de Novo lead (`ETAPAS_DE_LEAD`,
  `viraramLead` em `src/lib/domain/dashboard.ts`). Conta a primeira vez de cada rede.
- Dashboard: leads novos hoje, no mês e em 30 dias (com o gráfico e a comparação com os 30 dias
  anteriores), redes novas na Lista hoje, resultado do mês (Prospects, Abordados, Viraram lead,
  Proposta, Fechados; conversão = fechados sobre leads) e quantas redes há em cada etapa agora.

## Identidade visual

- Logo: `src/components/logo.tsx` (`Marca` é o símbolo do G, `Logo` é símbolo + nome). O símbolo
  foi redesenhado em vetor a partir da imagem da marca. O mesmo desenho está em `src/app/icon.svg`
  (ícone da aba) e em `src/app/apple-icon.png` (ícone na tela inicial do celular).
- Cores em `src/app/globals.css`: verde `#24AF4C` (marca), fundo `#0D1E25`. Botão no modo claro
  usa o verde escurecido `#178035` para o texto branco ter contraste.

## Publicação

- Endereço: `https://garden.agenciamidie.com` (projeto `garden` na Vercel, conta `agenciamidie-dev`).
- DNS: registro CNAME `garden` na zona `agenciamidie.com` da HostGator, apontando para
  `28442ef82822ce7f.vercel-dns-017.com.`. O site principal `agenciamidie.com` não depende disso.
- As variáveis de ambiente ficam na Vercel (Settings, Environment Variables). A chave de serviço
  está como "sensitive": ninguém consegue ler o valor pelo painel.
- Os links `.vercel.app` só abrem para quem está logado na Vercel; o domínio próprio é público
  (e a tela pede login).
- O Supabase sabe que o endereço oficial é este (`site_url` do Auth).

## 5. Etapas e quadros

Dois quadros (`quadro` em `ETAPAS`, `src/lib/domain/etapas.ts`):

- **Outbound** (`/outbound`, prospects de um funil): Lista, E-mail 1, WhatsApp 1, Ligação, E-mail 2,
  WhatsApp 2 e Descartado.
- **Comercial** (`/comercial`, leads de todos os funis): Novo lead, Reunião marcada, Diagnóstico
  feito, Proposta enviada, Negociação, Fechado e Perdido.

Regras:

- **Lead** é quem está no Comercial. Resposta positiva leva de qualquer etapa do Outbound para
  **Novo lead** (decisão do Nathan). Quem decide é o agente (`marcar_como_lead` no MCP) ou o Nathan
  (botões "É lead" e "Sem interesse" na tela E-mails, aba Respostas, e na ficha).
- "Sem interesse" vai para Descartado com o motivo "Respondeu sem interesse".
- Descartado e Perdido sempre pedem motivo (`PEDEM_MOTIVO`); "Outro" exige texto.
- "Pediu para não ser contatado" marca `naoContatar` e o lead nunca volta para a Lista nem para a
  cadência. Ele ainda pode ir para o Comercial, se a própria rede procurar a MIDIE.
- Sem resposta, sem verba, já tem agência, respondeu sem interesse: pode voltar para a Lista em 90
  dias (`voltarEm`). Fora do perfil: não volta.

Para criar ou renomear uma etapa: `ETAPAS` em `src/lib/domain/etapas.ts`, os testes e uma migração
com `alter type public.etapa add value` (ver `20261128150000_quadro_comercial.sql`).

## 6. Convenções

- Regra sem banco em `src/lib/domain/`, com teste ao lado.
- Telas só buscam dados e chamam as regras.
- Arrasto: `MouseSensor` com 6 px de distância e `TouchSensor` com 250 ms de espera. Sem a
  espera, rolar a tela no celular arrastaria cartões sem querer.
