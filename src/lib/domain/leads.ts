/**
 * O lead de prospecção (uma franqueadora) e a aplicação de uma mudança de
 * etapa: valida, troca a etapa e devolve a linha do histórico.
 *
 * Os campos seguem o primeiro prompt do Garden. Quando o Supabase entrar,
 * a tabela `leads` usa os mesmos nomes em snake_case.
 */
import {
  diasParaVoltar,
  PEDEM_MOTIVO,
  MOTIVO_NAO_CONTATAR,
  validarMudanca,
  type Etapa,
  type PedidoDeMudanca,
  type ResultadoMudanca,
} from "./etapas";

export interface Lead {
  id: string;
  rede: string;
  segmento: string;
  cidade: string;
  uf: string;
  unidades: number | null;
  investimentoFranqueado: string | null;
  anunciaFranquia: boolean;
  linkAnuncio: string | null;
  site: string | null;
  paginaFranquia: string | null;
  whatsapp: string | null;
  emailExpansao: string | null;
  decisor: string | null;
  cargo: string | null;
  /** nota de encaixe de 0 a 100, dada pelo Frank */
  nota: number | null;
  motivoNota: string | null;
  fonte: string | null;
  funil: string;
  etapa: Etapa;
  /** quando entrou na etapa atual (ISO, UTC) */
  etapaDesde: string;
  criadoPor: string;
  criadoEm: string;
  proximoPasso: string | null;
  proximoPassoEm: string | null;
  naoContatar: boolean;
  naoContatarEm: string | null;
  motivoDescarte: string | null;
  /** data em que o lead descartado pode voltar para a Lista */
  voltarEm: string | null;
}

export interface MudancaEtapa {
  leadId: string;
  de: Etapa | null;
  para: Etapa;
  /** quem moveu: pessoa ou agente; null quando foi regra automática */
  por: string | null;
  em: string;
  motivo: string | null;
}

export type ResultadoAplicacao =
  { ok: true; lead: Lead; historico: MudancaEtapa } | Extract<ResultadoMudanca, { ok: false }>;

const DIA_MS = 24 * 60 * 60 * 1000;

/** Valida e aplica a mudança. Não grava nada: quem chama decide onde salvar. */
export function aplicarMudanca(
  lead: Lead,
  pedido: PedidoDeMudanca,
  por: string | null,
  agora: Date = new Date(),
): ResultadoAplicacao {
  const v = validarMudanca(lead, pedido);
  if (!v.ok) return v;

  const em = agora.toISOString();
  const motivo = PEDEM_MOTIVO.has(pedido.para)
    ? pedido.motivoDescarte === "Outro"
      ? (pedido.motivoTexto?.trim() ?? null)
      : (pedido.motivoDescarte ?? null)
    : null;

  const novo: Lead = { ...lead, etapa: pedido.para, etapaDesde: em };

  if (PEDEM_MOTIVO.has(pedido.para) && pedido.motivoDescarte) {
    novo.motivoDescarte = motivo;
    const dias = diasParaVoltar(pedido.motivoDescarte);
    novo.voltarEm = dias === null ? null : new Date(agora.getTime() + dias * DIA_MS).toISOString();
    if (pedido.motivoDescarte === MOTIVO_NAO_CONTATAR) {
      novo.naoContatar = true;
      novo.naoContatarEm = em;
    }
  } else if (PEDEM_MOTIVO.has(lead.etapa)) {
    // saiu do descarte: o motivo antigo não vale mais
    novo.motivoDescarte = null;
    novo.voltarEm = null;
  }

  return {
    ok: true,
    lead: novo,
    historico: { leadId: lead.id, de: lead.etapa, para: pedido.para, por, em, motivo },
  };
}

/** Link wa.me com o número só em dígitos e o 55 do Brasil quando faltar. */
export function linkWhatsApp(numero: string | null): string | null {
  if (!numero) return null;
  let d = numero.replace(/\D/g, "");
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  return d.length >= 12 ? `https://wa.me/${d}` : null;
}

/** "há 3 dias", "há 5 h", "agora". */
export function tempoDesde(iso: string, agora: Date = new Date()): string {
  const min = Math.floor((agora.getTime() - new Date(iso).getTime()) / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? "há 1 dia" : `há ${d} dias`;
}

/** "Alimentação · Recife/PE", pulando o que estiver vazio (o agente nem sempre acha tudo). */
export function resumoLocal(lead: Pick<Lead, "segmento" | "cidade" | "uf">): string {
  const local = [lead.cidade, lead.uf].filter(Boolean).join("/");
  return [lead.segmento, local].filter(Boolean).join(" · ");
}
