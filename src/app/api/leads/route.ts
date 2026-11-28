/**
 * API dos agentes: criar lead (POST) e listar leads por etapa e funil (GET).
 */
import { comAgente, lerJson } from "@/lib/api/http";
import { buscarLeads, criarLead } from "@/lib/api/servico-leads";

export async function POST(req: Request) {
  return comAgente(req, async (agente) => criarLead(await lerJson(req), agente));
}

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  return comAgente(req, () =>
    buscarLeads({ etapa: p.get("etapa"), funil: p.get("funil"), limite: p.get("limite") }),
  );
}
