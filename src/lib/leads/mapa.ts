/**
 * Conversão entre a linha da tabela `leads` (snake_case) e o `Lead` usado
 * nas telas e regras (camelCase).
 */
import { ehEtapa } from "@/lib/domain/etapas";
import type { Lead, MudancaEtapa } from "@/lib/domain/leads";

export type LinhaLead = Record<string, unknown>;

const txt = (v: unknown) => (v == null ? null : String(v));

export function linhaParaLead(r: LinhaLead): Lead {
  const etapa = String(r.etapa);
  if (!ehEtapa(etapa)) throw new Error(`Etapa desconhecida no banco: ${etapa}`);
  return {
    id: String(r.id),
    rede: String(r.rede),
    segmento: txt(r.segmento) ?? "",
    cidade: txt(r.cidade) ?? "",
    uf: txt(r.uf) ?? "",
    unidades: r.unidades == null ? null : Number(r.unidades),
    investimentoFranqueado: txt(r.investimento_franqueado),
    anunciaFranquia: Boolean(r.anuncia_franquia),
    linkAnuncio: txt(r.link_anuncio),
    site: txt(r.site),
    paginaFranquia: txt(r.pagina_franquia),
    whatsapp: txt(r.whatsapp),
    emailExpansao: txt(r.email_expansao),
    decisor: txt(r.decisor),
    cargo: txt(r.cargo),
    nota: r.nota == null ? null : Number(r.nota),
    motivoNota: txt(r.motivo_nota),
    fonte: txt(r.fonte),
    funil: String(r.funil),
    etapa,
    etapaDesde: String(r.etapa_desde),
    criadoPor: String(r.criado_por),
    criadoEm: String(r.criado_em),
    proximoPasso: txt(r.proximo_passo),
    proximoPassoEm: txt(r.proximo_passo_em),
    naoContatar: Boolean(r.nao_contatar),
    naoContatarEm: txt(r.nao_contatar_em),
    motivoDescarte: txt(r.motivo_descarte),
    voltarEm: txt(r.voltar_em),
  };
}

/** Campos que mudam numa mudança de etapa, já no formato do banco. */
export function mudancaParaLinha(lead: Lead, por: string | null): LinhaLead {
  return {
    etapa: lead.etapa,
    etapa_alterada_por: por,
    motivo_descarte: lead.motivoDescarte,
    voltar_em: lead.voltarEm,
    nao_contatar: lead.naoContatar,
    nao_contatar_em: lead.naoContatarEm,
  };
}

export function linhaParaHistorico(r: LinhaLead): MudancaEtapa {
  const de = r.de == null ? null : String(r.de);
  const para = String(r.para);
  return {
    leadId: String(r.lead_id),
    de: de !== null && ehEtapa(de) ? de : null,
    para: ehEtapa(para) ? para : "lista",
    por: txt(r.por),
    em: String(r.em),
    motivo: txt(r.motivo),
  };
}
