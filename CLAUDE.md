# Garden: instruções para agentes

Leia `docs/MANUTENCAO.md` (mapa e regras) e `docs/PLANO.md` (o que vem a seguir) antes de mexer.

## Regras

- Tudo em português do Brasil: interface, comentários, commits e documentação.
- Nenhum travessão nos textos da interface.
- Horário de Brasília (`America/Sao_Paulo`) nas telas, UTC no banco.
- Regra de negócio sem banco fica em `src/lib/domain/`, com teste ao lado (`*.test.ts`).
- Todo arquivo começa com um comentário dizendo o que ele é. Comentários explicam o porquê.
- Nunca coloque chave, token ou senha no código ou no git.
- Lead "não contatar" nunca volta para a Lista nem para a cadência (`validarMudanca`).
- Antes de terminar: `pnpm typecheck && pnpm lint && pnpm test && pnpm build`.
- Mudou como algo funciona? Atualize `docs/MANUTENCAO.md` no mesmo commit.
