/**
 * API dos agentes: registrar uma atividade no lead (mensagem, ligação, nota).
 */
import { comAgente, lerJson } from "@/lib/api/http";
import { registrarAtividade } from "@/lib/api/servico-leads";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return comAgente(req, async (agente) => registrarAtividade(id, await lerJson(req), agente));
}
