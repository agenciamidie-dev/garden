/**
 * Quais agentes podem usar a API e o MCP do Garden. Todos usam a mesma chave,
 * então a trava é pelo nome que o agente diz (`?agente=` ou `x-agente`).
 *
 * Por decisão do Nathan (08/12/2026), só o Frank (que monta a Lista) segue
 * ligado; Chico e Justin estão pausados para economizar tokens. Para religar
 * alguém, acrescente o nome aqui.
 *
 * Atenção: isto só faz o Garden recusar as chamadas. O agente continua
 * rodando (e gastando tokens) até a tarefa dele ser pausada no Claude.
 */
export const AGENTES_LIBERADOS = ["Frank"] as const;

/** Compara sem diferenciar maiúscula, acento e espaços nas pontas. */
function normalizar(nome: string): string {
  return nome
    .trim()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();
}

/**
 * Se o agente pode usar o Garden. Sem nome (vale o nome da chave) fica de
 * fora: não dá para saber quem é.
 */
export function agenteLiberado(apelido: string | null): boolean {
  if (!apelido) return false;
  const n = normalizar(apelido);
  return AGENTES_LIBERADOS.some((a) => normalizar(a) === n);
}
