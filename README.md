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
