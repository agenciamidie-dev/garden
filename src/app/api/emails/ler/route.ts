/**
 * API dos agentes: ler as respostas da caixa e ligar cada uma ao lead.
 * Corpo opcional: { desde: "2026-11-28" } (padrão: últimos 7 dias).
 */
import { comAgente, lerJson } from "@/lib/api/http";
import { lerRespostas } from "@/lib/email/servico-email";

export const maxDuration = 60;

export async function POST(req: Request) {
  return comAgente(req, async () => {
    const corpo = ((await lerJson(req)) ?? {}) as Record<string, unknown>;
    return lerRespostas(corpo.desde);
  });
}
