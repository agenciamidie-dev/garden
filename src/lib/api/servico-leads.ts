/**
 * Operações de leads usadas pela API REST e pelo MCP. As duas portas chamam
 * daqui, para a regra (não duplicar, mudança de etapa, histórico) ser uma só.
 *
 * Usa a chave de serviço: quem chega aqui já passou por `autenticar`.
 * Cada função devolve { status, corpo } no formato da resposta HTTP.
 */
import "server-only";
import { normalizarDominio, normalizarTexto } from "@/lib/domain/duplicados";
import { MOTIVOS_DESCARTE, type MotivoDescarte } from "@/lib/domain/etapas";
import { aplicarMudanca } from "@/lib/domain/leads";
import { ehTipoAtividade, lerEtapa, lerLimite, validarCampos } from "@/lib/domain/entrada-lead";
import { linhaParaLead, mudancaParaLinha } from "@/lib/leads/mapa";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Agente } from "./agentes";

export type Resposta = { status: number; corpo: Record<string, unknown> };

const ok = (corpo: Record<string, unknown>, status = 200): Resposta => ({ status, corpo });
const erro = (status: number, mensagem: string, extra: Record<string, unknown> = {}): Resposta => ({
  status,
  corpo: { erro: mensagem, ...extra },
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Lead já existente com o mesmo domínio do site ou o mesmo nome de rede. */
async function buscarExistente(site: unknown, rede: unknown) {
  const sb = createAdminClient();
  const dominio = normalizarDominio(typeof site === "string" ? site : null);
  const nome = normalizarTexto(typeof rede === "string" ? rede : null);
  if (dominio) {
    const { data } = await sb
      .from("leads")
      .select("*")
      .eq("dominio_normalizado", dominio)
      .maybeSingle();
    if (data) return data;
  }
  if (nome) {
    const { data } = await sb.from("leads").select("*").eq("rede_normalizada", nome).maybeSingle();
    if (data) return data;
  }
  return null;
}

export async function leadExiste(site: unknown, nome: unknown): Promise<Resposta> {
  if (!site && !nome) return erro(400, "Informe site ou nome.");
  const lead = await buscarExistente(site, nome);
  return ok({ existe: Boolean(lead), lead: lead ?? null });
}

/**
 * Cria o lead. Agentes criam na Lista (prospect); o cadastro manual de quem
 * entrou em contato pede `etapaInicial: "novo_lead"`, direto no Comercial.
 */
export async function criarLead(
  entrada: unknown,
  agente: Agente,
  etapaInicial: "lista" | "novo_lead" = "lista",
): Promise<Resposta> {
  const v = validarCampos(entrada, true);
  if (!v.ok) return erro(400, "Dados inválidos.", { erros: v.erros });

  const existente = await buscarExistente(v.linha.site, v.linha.rede);
  if (existente) return ok({ duplicado: true, lead: existente });

  const sb = createAdminClient();
  const { data, error } = await sb
    .from("leads")
    .insert({
      ...v.linha,
      etapa: etapaInicial,
      etapa_alterada_por: agente.nome,
      criado_por: agente.nome,
      fonte: v.linha.fonte ?? agente.nome,
    })
    .select("*")
    .single();
  if (error) {
    // 23505: outro agente gravou a mesma rede no mesmo instante; o índice único segurou
    if (error.code === "23505") {
      const outro = await buscarExistente(v.linha.site, v.linha.rede);
      if (outro) return ok({ duplicado: true, lead: outro });
    }
    if (error.code === "23503") return erro(400, "Funil não existe.");
    return erro(500, "Não foi possível gravar o lead.");
  }
  return ok({ duplicado: false, lead: data }, 201);
}

export async function buscarLeads(filtro: {
  etapa?: unknown;
  funil?: unknown;
  limite?: unknown;
}): Promise<Resposta> {
  const sb = createAdminClient();
  let q = sb
    .from("leads")
    .select("*")
    .order("etapa_desde", { ascending: true })
    .limit(lerLimite(filtro.limite));
  if (filtro.etapa) {
    const etapa = lerEtapa(filtro.etapa);
    if (!etapa) return erro(400, "Etapa desconhecida.");
    q = q.eq("etapa", etapa);
  }
  if (typeof filtro.funil === "string" && filtro.funil) q = q.eq("funil", filtro.funil);
  const { data, error } = await q;
  if (error) return erro(500, "Não foi possível buscar os leads.");
  return ok({ total: data.length, leads: data });
}

export async function atualizarLead(
  id: string,
  entrada: unknown,
  agente: Agente,
): Promise<Resposta> {
  if (!UUID.test(id)) return erro(404, "Lead não encontrado.");
  const corpo = (typeof entrada === "object" && entrada !== null ? entrada : {}) as Record<
    string,
    unknown
  >;
  const { etapa, motivo_descarte, motivo_texto, ...campos } = corpo;

  const v = validarCampos(campos, false);
  if (!v.ok) return erro(400, "Dados inválidos.", { erros: v.erros });

  const sb = createAdminClient();
  const { data: atual } = await sb.from("leads").select("*").eq("id", id).maybeSingle();
  if (!atual) return erro(404, "Lead não encontrado.");

  let mudanca: Record<string, unknown> = {};
  if (etapa !== undefined && etapa !== atual.etapa) {
    const para = lerEtapa(etapa);
    if (!para) return erro(400, "Etapa desconhecida.");
    const motivo = MOTIVOS_DESCARTE.find((m) => m === motivo_descarte) as
      MotivoDescarte | undefined;
    if (motivo_descarte !== undefined && !motivo) {
      return erro(400, `motivo_descarte precisa ser um destes: ${MOTIVOS_DESCARTE.join(", ")}.`);
    }
    const r = aplicarMudanca(
      linhaParaLead(atual),
      {
        para,
        motivoDescarte: motivo,
        motivoTexto: typeof motivo_texto === "string" ? motivo_texto : undefined,
      },
      agente.nome,
    );
    if (!r.ok) return erro(409, r.erro);
    mudanca = mudancaParaLinha(r.lead, agente.nome);
  }

  if (Object.keys(v.linha).length === 0 && Object.keys(mudanca).length === 0) {
    return ok({ lead: atual, alterado: false });
  }

  const { data, error } = await sb
    .from("leads")
    .update({ ...v.linha, ...mudanca })
    .eq("id", id)
    .select("*")
    .single();
  if (error) {
    if (error.code === "23505")
      return erro(409, "Já existe outro lead com esse site ou nome de rede.");
    if (error.code === "23514")
      return erro(409, "Mudança recusada pelas regras do banco (ex.: lead não contatar).");
    return erro(500, "Não foi possível atualizar o lead.");
  }
  return ok({ lead: data, alterado: true });
}

export async function registrarAtividade(
  id: string,
  entrada: unknown,
  agente: Agente,
): Promise<Resposta> {
  if (!UUID.test(id)) return erro(404, "Lead não encontrado.");
  const e = (typeof entrada === "object" && entrada !== null ? entrada : {}) as Record<
    string,
    unknown
  >;
  if (!ehTipoAtividade(e.tipo)) {
    return erro(
      400,
      "tipo precisa ser: email_enviado, email_recebido, whatsapp_enviado, whatsapp_recebido, ligacao, nota ou automatico.",
    );
  }
  const texto = typeof e.texto === "string" ? e.texto.trim().slice(0, 5000) : null;
  const sb = createAdminClient();
  const { data: lead } = await sb.from("leads").select("id").eq("id", id).maybeSingle();
  if (!lead) return erro(404, "Lead não encontrado.");
  const { data, error } = await sb
    .from("atividades")
    .insert({
      lead_id: id,
      tipo: e.tipo,
      texto,
      por: agente.nome,
      regra: typeof e.regra === "string" ? e.regra.slice(0, 200) : null,
    })
    .select("*")
    .single();
  if (error) return erro(500, "Não foi possível registrar a atividade.");
  return ok({ atividade: data }, 201);
}
