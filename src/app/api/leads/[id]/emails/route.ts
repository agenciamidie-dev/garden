/**
 * API dos agentes: enviar e-mail para o lead (ou salvar como rascunho).
 * Corpo: { assunto, corpo, modo: "enviar" | "rascunho" }.
 */
import { comAgente, lerJson } from "@/lib/api/http";
import { enviarEmail } from "@/lib/email/servico-email";

// SMTP e IMAP podem levar alguns segundos
export const maxDuration = 60;

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return comAgente(req, async (agente) => {
    const corpo = ((await lerJson(req)) ?? {}) as Record<string, unknown>;
    return enviarEmail(id, corpo, agente);
  });
}
