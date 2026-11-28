/**
 * API dos agentes: editar um modelo de e-mail (inclusive ativar e desativar).
 */
import { comAgente, lerJson } from "@/lib/api/http";
import { atualizarModelo } from "@/lib/email/servico-modelos";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return comAgente(req, async () =>
    atualizarModelo(id, ((await lerJson(req)) ?? {}) as Record<string, unknown>),
  );
}
