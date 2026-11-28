/**
 * Configuração da caixa de e-mail (Titan), lida das variáveis de ambiente
 * do servidor. A senha (MAIL_PASS) fica só na Vercel, como segredo.
 */
import "server-only";
import { limiteDaRampa } from "@/lib/domain/email";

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
      limiteDiario: limiteDiario(),
    },
  };
}

/**
 * Limite de hoje. Com MAIL_RAMPA ("15,25,35,50") e MAIL_RAMPA_INICIO
 * ("2026-11-28"), sobe um degrau por semana (aquecimento do domínio); sem
 * eles, vale MAIL_DAILY_LIMIT.
 */
export function limiteDiario(agora: Date = new Date()): number {
  const fixo = Number(process.env.MAIL_DAILY_LIMIT ?? 10);
  const degraus = (process.env.MAIL_RAMPA ?? "")
    .split(",")
    .map((x) => Number(x.trim()))
    .filter((x) => x > 0);
  return limiteDaRampa(
    degraus,
    process.env.MAIL_RAMPA_INICIO?.trim() || null,
    Number.isInteger(fixo) && fixo >= 0 ? fixo : 10,
    agora,
  );
}

/** WhatsApp comercial do Nathan (só dígitos, com 55), usado no {{link_whatsapp}}. */
export function whatsappComercial(): string | null {
  const d = (process.env.WHATSAPP_COMERCIAL ?? "").replace(/\D/g, "");
  return d.length >= 12 ? d : null;
}
