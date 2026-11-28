/**
 * Conversa com o Titan: envio por SMTP, cópia na pasta Enviados e leitura
 * da Caixa de entrada por IMAP. Sem regra de negócio aqui (ver
 * src/lib/email/servico-email.ts e src/lib/domain/email.ts).
 */
import "server-only";
import { randomUUID } from "node:crypto";
import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import nodemailer from "nodemailer";
import MailComposer from "nodemailer/lib/mail-composer";
import type { ConfigEmail } from "./config";

const TEMPO_LIMITE_MS = 15_000;

function transporte(c: ConfigEmail) {
  return nodemailer.createTransport({
    host: c.smtpHost,
    port: c.smtpPort,
    secure: c.smtpPort === 465,
    auth: { user: c.usuario, pass: c.senha },
    connectionTimeout: TEMPO_LIMITE_MS,
    greetingTimeout: TEMPO_LIMITE_MS,
    socketTimeout: TEMPO_LIMITE_MS,
  });
}

function imap(c: ConfigEmail) {
  return new ImapFlow({
    host: c.imapHost,
    port: c.imapPort,
    secure: c.imapPort === 993,
    auth: { user: c.usuario, pass: c.senha },
    logger: false,
    connectionTimeout: TEMPO_LIMITE_MS,
    greetingTimeout: TEMPO_LIMITE_MS,
    socketTimeout: TEMPO_LIMITE_MS * 2,
  });
}

/** Message-ID novo no domínio da caixa, sem os sinais < >. */
export function novoMessageId(c: ConfigEmail): string {
  const dominio = c.usuario.split("@")[1] ?? "agenciamidie.com";
  return `${randomUUID()}@${dominio}`;
}

export type Envio = { para: string; assunto: string; corpo: string; messageId: string };

/**
 * Envia em texto simples (sem HTML, imagem ou rastreio), com o cabeçalho de
 * descadastro. Monta a mensagem uma vez só e usa a mesma para enviar e para
 * guardar na pasta Enviados. Lança erro se o SMTP recusar.
 */
export async function enviarPorSmtp(c: ConfigEmail, e: Envio): Promise<{ bruto: Buffer }> {
  const bruto = await new MailComposer({
    from: { name: c.nomeRemetente, address: c.usuario },
    to: e.para,
    subject: e.assunto,
    text: e.corpo,
    messageId: `<${e.messageId}>`,
    date: new Date(),
    headers: { "List-Unsubscribe": `<mailto:${c.usuario}?subject=sair>` },
  })
    .compile()
    .build();
  await transporte(c).sendMail({ envelope: { from: c.usuario, to: [e.para] }, raw: bruto });
  return { bruto };
}

/** Guarda o e-mail enviado na pasta Enviados do Titan. Falha aqui não desfaz o envio. */
export async function guardarEmEnviados(c: ConfigEmail, bruto: Buffer): Promise<void> {
  const cliente = imap(c);
  await cliente.connect();
  try {
    const pastas = await cliente.list();
    const enviados =
      pastas.find((p) => p.specialUse === "\\Sent")?.path ??
      pastas.find((p) => /^(sent|enviados|itens enviados)$/i.test(p.name))?.path ??
      "Sent";
    await cliente.append(enviados, bruto, ["\\Seen"]);
  } finally {
    await cliente.logout().catch(() => undefined);
  }
}

export type MensagemLida = {
  messageId: string | null;
  inReplyTo: string | null;
  referencias: string | null;
  de: string;
  assunto: string;
  texto: string;
  data: string | null;
  autoSubmitted: string | null;
  precedence: string | null;
};

function cabecalho(v: unknown): string | null {
  return typeof v === "string" ? v : null;
}

/** Lê as mensagens da Caixa de entrada desde a data (as 100 mais novas). */
export async function lerCaixaDeEntrada(c: ConfigEmail, desde: Date): Promise<MensagemLida[]> {
  const cliente = imap(c);
  await cliente.connect();
  const lidas: MensagemLida[] = [];
  try {
    const trava = await cliente.getMailboxLock("INBOX");
    try {
      const uids = (await cliente.search({ since: desde }, { uid: true })) || [];
      const ultimos = uids.slice(-100);
      if (ultimos.length) {
        for await (const m of cliente.fetch(ultimos, { source: true }, { uid: true })) {
          if (!m.source) continue;
          const p = await simpleParser(m.source);
          const refs = p.references;
          lidas.push({
            messageId: p.messageId ?? null,
            inReplyTo: p.inReplyTo ?? null,
            referencias: Array.isArray(refs) ? refs.join(" ") : (refs ?? null),
            de: p.from?.value[0]?.address?.toLowerCase() ?? "",
            assunto: p.subject ?? "",
            texto: (p.text ?? "").slice(0, 20_000),
            data: p.date ? p.date.toISOString() : null,
            autoSubmitted: cabecalho(p.headers.get("auto-submitted")),
            precedence: cabecalho(p.headers.get("precedence")),
          });
        }
      }
    } finally {
      trava.release();
    }
  } finally {
    await cliente.logout().catch(() => undefined);
  }
  return lidas;
}

/** Testa o login no SMTP e no IMAP. */
export async function testarConexao(c: ConfigEmail): Promise<{ smtp: string; imap: string }> {
  const r = { smtp: "ok", imap: "ok" };
  try {
    await transporte(c).verify();
  } catch (e) {
    r.smtp = `falhou: ${(e as Error).message}`;
  }
  const cliente = imap(c);
  try {
    await cliente.connect();
  } catch (e) {
    r.imap = `falhou: ${(e as Error).message}`;
  } finally {
    await cliente.logout().catch(() => undefined);
  }
  return r;
}
