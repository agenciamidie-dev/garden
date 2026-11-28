/**
 * API dos agentes: atualizar campos e mudar a etapa de um lead.
 */
import { comAgente, lerJson } from "@/lib/api/http";
import { atualizarLead } from "@/lib/api/servico-leads";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return comAgente(req, async (agente) => atualizarLead(id, await lerJson(req), agente));
}
