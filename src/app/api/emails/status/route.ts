/**
 * API dos agentes: envios que restam hoje e se o SMTP e o IMAP funcionam.
 */
import { comAgente } from "@/lib/api/http";
import { statusEmail } from "@/lib/email/servico-email";

export const maxDuration = 60;

export async function GET(req: Request) {
  return comAgente(req, () => statusEmail());
}
