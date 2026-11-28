/**
 * Configuração da caixa de e-mail (Titan), lida das variáveis de ambiente
 * do servidor. A senha (MAIL_PASS) fica só na Vercel, como segredo.
 */
import "server-only";

export type ConfigEmail = {
  smtpHost: string;
  smtpPort: number;
  imapHost: string;
  imapPort: number;
  usuario: string;
  senha: string;
  nomeRemetente: string;
  limiteDiario: number;
};

/** Configuração completa, ou a lista do que falta. */
export function configEmail(): { ok: true; config: ConfigEmail } | { ok: false; faltam: string[] } {
  const e = process.env;
  const faltam = [
    "SMTP_HOST",
    "SMTP_PORT",
    "IMAP_HOST",
    "IMAP_PORT",
    "MAIL_USER",
    "MAIL_PASS",
  ].filter((k) => !e[k]);
  if (faltam.length) return { ok: false, faltam };
  const limite = Number(e.MAIL_DAILY_LIMIT ?? 10);
  return {
    ok: true,
    config: {
      smtpHost: e.SMTP_HOST!,
      smtpPort: Number(e.SMTP_PORT),
      imapHost: e.IMAP_HOST!,
      imapPort: Number(e.IMAP_PORT),
      usuario: e.MAIL_USER!,
      senha: e.MAIL_PASS!,
      nomeRemetente: e.MAIL_FROM_NAME || "MIDIE",
      limiteDiario: Number.isInteger(limite) && limite >= 0 ? limite : 10,
    },
  };
}

/** Limite diário mesmo sem a senha configurada (para status e telas). */
export function limiteDiario(): number {
  const n = Number(process.env.MAIL_DAILY_LIMIT ?? 10);
  return Number.isInteger(n) && n >= 0 ? n : 10;
}

/** WhatsApp comercial do Nathan (só dígitos, com 55), usado no {{link_whatsapp}}. */
export function whatsappComercial(): string | null {
  const d = (process.env.WHATSAPP_COMERCIAL ?? "").replace(/\D/g, "");
  return d.length >= 12 ? d : null;
}
