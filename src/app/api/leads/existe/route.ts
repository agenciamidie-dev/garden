/**
 * API dos agentes: já existe lead com este site ou nome de rede?
 */
import { comAgente } from "@/lib/api/http";
import { leadExiste } from "@/lib/api/servico-leads";

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  return comAgente(req, () => leadExiste(p.get("site"), p.get("nome")));
}
