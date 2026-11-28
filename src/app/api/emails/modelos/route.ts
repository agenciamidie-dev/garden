/**
 * API dos agentes: listar (GET) e criar (POST) modelos de e-mail em rotação.
 */
import { comAgente, lerJson } from "@/lib/api/http";
import { criarModelo, listarModelos } from "@/lib/email/servico-modelos";

export async function GET(req: Request) {
  return comAgente(req, async () => ({ status: 200, corpo: { modelos: await listarModelos() } }));
}

export async function POST(req: Request) {
  return comAgente(req, async (agente) =>
    criarModelo(((await lerJson(req)) ?? {}) as Record<string, unknown>, agente.nome),
  );
}
