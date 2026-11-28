# Garden

CRM de prospecção da MIDIE para redes de franquia. Os leads são criados e movidos principalmente
por agentes de IA (Frank, o Prospectador, e os agentes de cada etapa da cadência), e o Nathan
acompanha e mexe pela tela.

## Estado atual

- **Login** com e-mail e senha. O primeiro acesso cria a conta do dono uma única vez.
- **Pipeline (kanban)** em `/pipeline`, ligado ao Supabase: arrasto no computador e no celular,
  ficha do lead, descarte com motivo e histórico de etapas gravado pelo banco.

O plano completo está em [`docs/PLANO.md`](docs/PLANO.md). O mapa do código e as regras de
manutenção estão em [`docs/MANUTENCAO.md`](docs/MANUTENCAO.md).

## API e MCP para os agentes

Todos os agentes usam a mesma chave (`gdn_...`, cadastrada como "Agentes MIDIE"). O banco guarda só
o hash; a chave aparece uma vez, na criação. Endereço: `https://garden.agenciamidie.com`.

Cada agente diz o próprio nome em `?agente=Nome` (ou no cabeçalho `x-agente: Nome`). É esse nome
que aparece no histórico do lead ("criado por", "movido por"). Sem ele, aparece "Agentes MIDIE".

Autenticação: cabeçalho `Authorization: Bearer gdn_...` (ou `x-api-key: gdn_...`).

Campos do lead (snake_case): `rede` (obrigatório ao criar), `segmento`, `cidade`, `uf`, `unidades`,
`investimento_franqueado`, `anuncia_franquia`, `link_anuncio`, `site`, `pagina_franquia`, `whatsapp`,
`email_expansao`, `decisor`, `cargo`, `nota` (0 a 100), `motivo_nota`, `fonte`, `funil`,
`proximo_passo`, `proximo_passo_em`.

Etapas do Outbound: `lista`, `email_1`, `whatsapp_1`, `ligacao`, `email_2`, `whatsapp_2`,
`descartado`. Etapas do Comercial: `novo_lead`, `reuniao_marcada`, `diagnostico_feito`,
`proposta_enviada`, `negociacao`, `fechado`, `perdido`. Resposta positiva: `marcar_como_lead`.

### API REST

```bash
# criar lead (entra em Lista). Mesmo domínio ou mesmo nome de rede: devolve o existente com "duplicado": true
curl -X POST https://garden.agenciamidie.com/api/leads \
  -H "Authorization: Bearer $GARDEN_CHAVE" -H "Content-Type: application/json" \
  -d '{"rede":"Rede Exemplo","site":"https://redeexemplo.com.br","uf":"SP","nota":85}'

# listar por etapa e funil
curl "https://garden.agenciamidie.com/api/leads?etapa=lista&funil=prospeccao&limite=10" \
  -H "Authorization: Bearer $GARDEN_CHAVE"

# já existe?
curl "https://garden.agenciamidie.com/api/leads/existe?site=redeexemplo.com.br&nome=Rede%20Exemplo" \
  -H "Authorization: Bearer $GARDEN_CHAVE"

# atualizar campos e/ou mudar etapa (descartado exige motivo_descarte)
curl -X PATCH https://garden.agenciamidie.com/api/leads/ID_DO_LEAD \
  -H "Authorization: Bearer $GARDEN_CHAVE" -H "Content-Type: application/json" \
  -d '{"etapa":"email_1","proximo_passo":"Mandar WhatsApp 1"}'

# registrar atividade (email_enviado, email_recebido, whatsapp_enviado, whatsapp_recebido, ligacao, nota, automatico)
curl -X POST https://garden.agenciamidie.com/api/leads/ID_DO_LEAD/atividades \
  -H "Authorization: Bearer $GARDEN_CHAVE" -H "Content-Type: application/json" \
  -d '{"tipo":"email_enviado","texto":"Primeiro e-mail da cadência"}'
```

Respostas de erro vêm em `{"erro": "...", "erros": [...]}` com status 400, 401, 404 ou 409.

### MCP

Ferramentas: `criar_lead`, `buscar_leads`, `lead_existe`, `atualizar_lead`, `mover_etapa`,
`registrar_atividade`, `marcar_como_lead` e as de e-mail (abaixo).

Claude Code:

```bash
claude mcp add --transport http garden "https://garden.agenciamidie.com/api/mcp?agente=Frank" --header "Authorization: Bearer gdn_SUA_CHAVE"
```

Claude Desktop (Configurações, Conectores, Adicionar conector personalizado), que não deixa pôr
cabeçalho: use a chave no endereço,
`https://garden.agenciamidie.com/api/mcp?chave=gdn_SUA_CHAVE&agente=Frank`.

Exemplo de uso na conversa: "use lead_existe para conferir a rede X e, se não existir, criar_lead
com os dados da ficha".

### E-mail (caixa contato@agenciamidie.com, Titan)

Ferramentas do MCP: `enviar_email`, `aprovar_rascunhos`, `ler_respostas`, `status_email`,
`listar_modelos`, `criar_modelo`, `atualizar_modelo` e `estatisticas_modelos`.

Modelos em rotação (até 3 ativos por toque, Configurações, E-mails): envie com `"modelo":"rotacao"`
e sem assunto e corpo; o Garden escolhe o modelo menos usado e preenche `{{primeiro_nome}}`, `{{rede}}`
etc. Rotas: `GET/POST /api/emails/modelos`, `PATCH /api/emails/modelos/{id}`,
`GET /api/emails/modelos/estatisticas?desde=2026-11-01`.

```bash
# enviar (ou "modo":"rascunho" para o Nathan aprovar na tela E-mails)
curl -X POST https://garden.agenciamidie.com/api/leads/ID_DO_LEAD/emails \
  -H "Authorization: Bearer $GARDEN_CHAVE" -H "x-agente: Justin" -H "Content-Type: application/json" \
  -d '{"assunto":"Expansão da Rede X","corpo":"Olá, ...","modo":"enviar"}'

# aprovar rascunhos (lista de ids ou "todos")
curl -X POST https://garden.agenciamidie.com/api/emails/aprovar \
  -H "Authorization: Bearer $GARDEN_CHAVE" -H "Content-Type: application/json" -d '{"ids":"todos"}'

# ler respostas (desde é opcional; padrão: últimos 7 dias)
curl -X POST https://garden.agenciamidie.com/api/emails/ler \
  -H "Authorization: Bearer $GARDEN_CHAVE" -H "Content-Type: application/json" -d '{"desde":"2026-11-28"}'

# quantos envios restam hoje e se SMTP/IMAP funcionam
curl https://garden.agenciamidie.com/api/emails/status -H "Authorization: Bearer $GARDEN_CHAVE"
```

Regras: destinatário é o `email_expansao` do lead; recusa lead sem e-mail, "não contatar" ou
descartado; limite diário (`MAIL_DAILY_LIMIT`, horário de Brasília); texto simples com rodapé "responda
SAIR" e cabeçalho `List-Unsubscribe`; lead na Lista vai para E-mail 1 no primeiro envio. Resposta pedindo
para sair marca "não contatar" e move para Descartado.

### Criar ou desligar uma chave

Ainda sem tela: pelo SQL do Supabase. Gere uma chave `gdn_` + 40 caracteres aleatórios, grave só o
hash SHA-256 em `agentes (nome, chave_hash)` e entregue a chave ao agente. Para desligar:
`update agentes set ativo = false where nome = '...'`.

## Rodar

```bash
pnpm install
cp .env.example .env.local   # preencha com as chaves do Supabase
pnpm dev
```

Abra `http://localhost:3000`.

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

## Tecnologia

Next.js 15 (App Router), React 19, Tailwind 4, dnd-kit, Supabase (Postgres, Auth) e Vitest. A
mesma base do MIDIE360. Publicação na Vercel.
