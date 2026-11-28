"use server";

/**
 * Ações da tela de E-mails e da ficha do lead: aprovar e descartar
 * rascunhos, ler respostas agora e listar os e-mails de um lead. Toda ação
 * confere o login antes; quem aprova fica registrado com o nome do usuário.
 */
import { revalidatePath } from "next/cache";
import {
  aprovarRascunhos,
  descartarRascunho,
  emailsDoLead,
  lerRespostas,
} from "@/lib/email/servico-email";
import { usuarioAtual } from "@/lib/supabase/server";
import { moverLead } from "../outbound/actions";

export type ResultadoAcao = { ok: boolean; mensagem: string };

const SEM_LOGIN: ResultadoAcao = { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };

export async function aprovarAcao(ids: string[] | "todos"): Promise<ResultadoAcao> {
  const u = await usuarioAtual();
  if (!u) return SEM_LOGIN;
  const r = await aprovarRascunhos(ids, u.nome);
  revalidatePath("/emails");
  if (r.status >= 400) return { ok: false, mensagem: String(r.corpo.erro) };
  const enviados = Number(r.corpo.enviados ?? 0);
  const resultados = (r.corpo.resultados ?? []) as { erro?: string }[];
  const falha = resultados.find((x) => x.erro)?.erro;
  return {
    ok: enviados > 0 || !falha,
    mensagem:
      `${enviados} ${enviados === 1 ? "e-mail enviado" : "e-mails enviados"}. ` +
      `Restam ${r.corpo.restantes_hoje} hoje.` +
      (falha ? ` Atenção: ${falha}` : ""),
  };
}

export async function descartarAcao(id: string): Promise<ResultadoAcao> {
  const u = await usuarioAtual();
  if (!u) return SEM_LOGIN;
  const r = await descartarRascunho(id);
  revalidatePath("/emails");
  return r.status >= 400
    ? { ok: false, mensagem: String(r.corpo.erro) }
    : { ok: true, mensagem: "Rascunho descartado." };
}

export async function lerRespostasAcao(): Promise<ResultadoAcao> {
  const u = await usuarioAtual();
  if (!u) return SEM_LOGIN;
  const r = await lerRespostas(undefined);
  revalidatePath("/emails");
  if (r.status >= 400) return { ok: false, mensagem: String(r.corpo.erro) };
  const n = Number(r.corpo.novas ?? 0);
  return { ok: true, mensagem: n === 0 ? "Nenhuma resposta nova." : `${n} resposta(s) nova(s).` };
}

export async function emailsDoLeadAcao(leadId: string) {
  const u = await usuarioAtual();
  if (!u) return [];
  return emailsDoLead(leadId);
}

/**
 * Resposta positiva: o lead sai do Outbound e entra no Comercial, em Novo
 * lead. Resposta negativa: vai para Descartado com "Respondeu sem interesse".
 */
export async function classificarResposta(
  leadId: string,
  interessado: boolean,
): Promise<ResultadoAcao> {
  const u = await usuarioAtual();
  if (!u) return SEM_LOGIN;
  const r = await moverLead(
    leadId,
    interessado
      ? { para: "novo_lead" }
      : { para: "descartado", motivoDescarte: "Respondeu sem interesse" },
  );
  revalidatePath("/emails");
  if (!r.ok) return { ok: false, mensagem: r.erro };
  return {
    ok: true,
    mensagem: interessado
      ? `${r.lead.rede} agora é lead: foi para o Comercial, em Novo lead.`
      : `${r.lead.rede} foi para Descartado (respondeu sem interesse).`,
  };
}
