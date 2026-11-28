# Garden

CRM de prospecção da MIDIE para redes de franquia. Os leads são criados e movidos principalmente
por agentes de IA (Frank, o Prospectador, e os agentes de cada etapa da cadência), e o Nathan
acompanha e mexe pela tela.

## Estado atual

- **Pipeline (kanban)** em `/pipeline`, com arrasto no computador e no celular, ficha do lead,
  descarte com motivo e histórico de etapas.
- **Modo de demonstração:** ainda não há banco. Os leads são fictícios e as mudanças ficam no
  navegador (`localStorage`). A troca para o Supabase acontece só em
  `src/lib/leads/repositorio.ts`.

O plano completo está em [`docs/PLANO.md`](docs/PLANO.md). O mapa do código e as regras de
manutenção estão em [`docs/MANUTENCAO.md`](docs/MANUTENCAO.md).

## Rodar

```bash
pnpm install
pnpm dev
```

Abra `http://localhost:3000`.

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

## Tecnologia

Next.js 15 (App Router), React 19, Tailwind 4, dnd-kit e Vitest. A mesma base do MIDIE360. O
Supabase e a Vercel entram na fase 0, quando o banco for criado.
