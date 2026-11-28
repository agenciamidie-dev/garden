"use server";

/**
 * Ações do servidor do pipeline: mover lead de etapa e ler o histórico.
 * Toda ação confere o login de novo, mesmo que a tela já exija.
 */
import type { Etapa, PedidoDeMudanca } from "@/lib/domain/etapas";
import { aplicarMudanca, type Lead, type MudancaEtapa } from "@/lib/domain/leads";
import { linhaParaHistorico, linhaParaLead, mudancaParaLinha } from "@/lib/leads/mapa";
import { criarLead, registrarAtividade } from "@/lib/api/servico-leads";
import { usuarioAtual } from "@/lib/supabase/server";

export type RespostaMover = { ok: true; lead: Lead } | { ok: false; erro: string };

export async function moverLead(leadId: string, pedido: PedidoDeMudanca): Promise<RespostaMover> {
  const u = await usuarioAtual();
  if (!u) return { ok: false, erro: "Sua sessão expirou. Entre de novo." };

  const { data, error } = await u.supabase.from("leads").select("*").eq("id", leadId).single();
  if (error || !data) return { ok: false, erro: "Lead não encontrado." };

  const r = aplicarMudanca(linhaParaLead(data), pedido, u.nome);
  if (!r.ok) return r;

  const { data: salvo, error: erroSalvar } = await u.supabase
    .from("leads")
    .update(mudancaParaLinha(r.lead, u.nome))
    .eq("id", leadId)
    // só grava se ninguém mexeu na etapa enquanto isso
    .eq("etapa", data.etapa as Etapa)
    .select("*")
    .single();
  if (erroSalvar || !salvo) {
    return { ok: false, erro: "Não foi possível salvar. Recarregue a página e tente de novo." };
  }
  return { ok: true, lead: linhaParaLead(salvo) };
}

export async function historicoDoLead(leadId: string): Promise<MudancaEtapa[]> {
  const u = await usuarioAtual();
  if (!u) return [];
  const { data } = await u.supabase
    .from("lead_etapas_historico")
    .select("*")
    .eq("lead_id", leadId)
    .order("em", { ascending: false })
    .limit(200);
  return (data ?? []).map(linhaParaHistorico);
}

export type RespostaNovoLead =
  | { ok: true; lead: Lead }
  | {
      ok: false;
      erro: string;
      erros?: string[];
      existente?: { id: string; rede: string; etapa: string };
    };

/**
 * Cadastro manual de quem entrou em contato (por e-mail, indicação...): entra
 * direto no Comercial, em Novo lead, porque já demonstrou interesse. Passa
 * pela mesma regra de não duplicar da API dos agentes.
 */
export async function criarLeadManual(
  dados: Record<string, unknown>,
  observacao: string,
): Promise<RespostaNovoLead> {
  const u = await usuarioAtual();
  if (!u) return { ok: false, erro: "Sua sessão expirou. Entre de novo." };

  // campos vazios do formulário não entram (validarCampos recusaria número vazio)
  const limpos = Object.fromEntries(
    Object.entries(dados).filter(([, v]) => v !== "" && v !== null && v !== undefined),
  );
  if (typeof limpos.unidades === "string") limpos.unidades = Number(limpos.unidades);

  const agente = { id: u.id, nome: u.nome };
  const r = await criarLead(limpos, agente, "novo_lead");
  if (r.status >= 400) {
    return {
      ok: false,
      erro: String(r.corpo.erro),
      erros: (r.corpo.erros as string[] | undefined) ?? undefined,
    };
  }
  const linha = r.corpo.lead as Record<string, unknown>;
  if (r.corpo.duplicado) {
    return {
      ok: false,
      erro: `Esta rede já está no Garden: ${String(linha.rede)}.`,
      existente: { id: String(linha.id), rede: String(linha.rede), etapa: String(linha.etapa) },
    };
  }
  if (observacao.trim()) {
    await registrarAtividade(String(linha.id), { tipo: "nota", texto: observacao.trim() }, agente);
  }
  return { ok: true, lead: linhaParaLead(linha) };
}
