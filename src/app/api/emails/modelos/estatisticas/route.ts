/**
 * API dos agentes: números de cada modelo (enviados, respostas, taxa, leads,
 * pedidos de saída). `?desde=2026-11-01` filtra pela data de envio.
 */
import { comAgente } from "@/lib/api/http";
import { estatisticasModelos } from "@/lib/email/servico-modelos";

export async function GET(req: Request) {
  const desde = new URL(req.url).searchParams.get("desde") ?? undefined;
  return comAgente(req, () => estatisticasModelos(desde));
}
