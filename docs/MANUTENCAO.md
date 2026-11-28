# Guia de manutenção do Garden

Como o sistema funciona hoje e onde mexer em cada coisa. Atualizado em 28/11/2026.

## 1. O que existe

| Parte                                   | Onde                                    |
| --------------------------------------- | --------------------------------------- |
| Tela do pipeline (kanban)               | `src/app/pipeline/quadro.tsx`           |
| Janela de descarte                      | `src/app/pipeline/dialogo-descarte.tsx` |
| Ficha do lead (gaveta)                  | `src/app/pipeline/ficha-lead.tsx`       |
| Etapas, blocos e regras de mudança      | `src/lib/domain/etapas.ts` (com testes) |
| Lead, aplicação da mudança, wa.me       | `src/lib/domain/leads.ts` (com testes)  |
| Onde os leads ficam guardados           | `src/lib/leads/repositorio.ts`          |
| Leads fictícios do modo de demonstração | `src/lib/leads/exemplos.ts`             |

## 2. Etapas

Lista, E-mail 1, WhatsApp 1, Ligação, E-mail 2, WhatsApp 2 (cadência), Reunião marcada,
Diagnóstico feito, Proposta enviada, Negociação (funil), Fechado e Descartado (resultado).

- Quem responde em qualquer toque pula para Reunião marcada.
- Descartado exige motivo. "Outro" exige texto.
- "Pediu para não ser contatado" marca `naoContatar` e o lead nunca volta para a Lista nem para a
  cadência. Ele ainda pode seguir no funil, se a própria rede procurar a MIDIE.
- Sem resposta, sem verba ou já tem agência: pode voltar para a Lista em 90 dias (`voltarEm`).
- Fora do perfil: não volta.

Para criar ou renomear uma etapa, mexa em `ETAPAS` (`src/lib/domain/etapas.ts`) e nos testes.

## 3. Modo de demonstração

Ainda não há banco. `repositorioLocal()` guarda no `localStorage` do navegador e cai nos leads de
exemplo quando não há nada salvo. O botão "Reiniciar exemplos" volta tudo ao início. Quando o
Supabase entrar, crie outro repositório com a mesma interface `RepositorioLeads` e apague o modo
de demonstração.

## 4. Convenções

- Regra sem banco em `src/lib/domain/`, com teste ao lado.
- Telas só buscam dados e chamam as regras.
- Arrasto: `MouseSensor` com 6 px de distância e `TouchSensor` com 250 ms de espera. Sem a
  espera, rolar a tela no celular arrastaria cartões sem querer.
