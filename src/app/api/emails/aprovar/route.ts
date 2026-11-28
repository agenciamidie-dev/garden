/**
 * API dos agentes: enviar rascunhos aprovados. Corpo: { ids: [...] } ou { ids: "todos" }.
 */
import { comAgente, lerJson } from "@/lib/api/http";
import { aprovarRascunhos } from "@/lib/email/servico-email";

export const maxDuration = 60;

export async function POST(req: Request) {
  return comAgente(req, async (agente) => {
    const corpo = ((await lerJson(req)) ?? {}) as Record<string, unknown>;
    return aprovarRascunhos(corpo.ids, agente.nome);
  });
}
