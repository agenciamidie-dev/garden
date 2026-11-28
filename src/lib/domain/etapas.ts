/**
 * Etapas dos dois quadros e as regras de mudança de etapa.
 *
 * Outbound (prospects, quem ainda não demonstrou interesse):
 *   Lista (o Frank deixa as redes do dia), os cinco toques da cadência
 *   (e-mail, WhatsApp, ligação, e-mail, WhatsApp) e Descartado.
 * Comercial (leads de todos os funis, quem demonstrou interesse):
 *   Novo lead, Reunião marcada, Diagnóstico feito, Proposta enviada,
 *   Negociação, Fechado e Perdido.
 *
 * Quem responde positivamente em qualquer toque vai para Novo lead (decisão
 * do Nathan; quem decide é o agente ou o Nathan). Descartado e Perdido
 * sempre pedem motivo, para o painel saber por que perdemos.
 *
 * Aqui só a regra, sem banco e sem tela, para poder testar.
 */

export type Etapa =
  | "lista"
  | "email_1"
  | "whatsapp_1"
  | "ligacao"
  | "email_2"
  | "whatsapp_2"
  | "descartado"
  | "novo_lead"
  | "reuniao_marcada"
  | "diagnostico_feito"
  | "proposta_enviada"
  | "negociacao"
  | "fechado"
  | "perdido";

export type Quadro = "outbound" | "comercial";
export type Bloco = "lista" | "cadencia" | "funil" | "fim";
export type Canal = "email" | "whatsapp" | "ligacao";

export interface EtapaInfo {
  chave: Etapa;
  nome: string;
  quadro: Quadro;
  bloco: Bloco;
  /** canal do toque, só nas etapas da cadência */
  canal?: Canal;
  /** classe de cor do ponto ao lado do nome da coluna */
  cor: string;
}

export const ETAPAS: readonly EtapaInfo[] = [
  { chave: "lista", nome: "Lista", quadro: "outbound", bloco: "lista", cor: "bg-slate-400" },
  {
    chave: "email_1",
    nome: "E-mail 1",
    quadro: "outbound",
    bloco: "cadencia",
    canal: "email",
    cor: "bg-sky-500",
  },
  {
    chave: "whatsapp_1",
    nome: "WhatsApp 1",
    quadro: "outbound",
    bloco: "cadencia",
    canal: "whatsapp",
    cor: "bg-emerald-500",
  },
  {
    chave: "ligacao",
    nome: "Ligação",
    quadro: "outbound",
    bloco: "cadencia",
    canal: "ligacao",
    cor: "bg-amber-500",
  },
  {
    chave: "email_2",
    nome: "E-mail 2",
    quadro: "outbound",
    bloco: "cadencia",
    canal: "email",
    cor: "bg-sky-500",
  },
  {
    chave: "whatsapp_2",
    nome: "WhatsApp 2",
    quadro: "outbound",
    bloco: "cadencia",
    canal: "whatsapp",
    cor: "bg-emerald-500",
  },
  { chave: "descartado", nome: "Descartado", quadro: "outbound", bloco: "fim", cor: "bg-red-500" },
  {
    chave: "novo_lead",
    nome: "Novo lead",
    quadro: "comercial",
    bloco: "funil",
    cor: "bg-teal-500",
  },
  {
    chave: "reuniao_marcada",
    nome: "Reunião marcada",
    quadro: "comercial",
    bloco: "funil",
    cor: "bg-violet-500",
  },
  {
    chave: "diagnostico_feito",
    nome: "Diagnóstico feito",
    quadro: "comercial",
    bloco: "funil",
    cor: "bg-violet-500",
  },
  {
    chave: "proposta_enviada",
    nome: "Proposta enviada",
    quadro: "comercial",
    bloco: "funil",
    cor: "bg-violet-500",
  },
  {
    chave: "negociacao",
    nome: "Negociação",
    quadro: "comercial",
    bloco: "funil",
    cor: "bg-violet-500",
  },
  { chave: "fechado", nome: "Fechado", quadro: "comercial", bloco: "fim", cor: "bg-green-600" },
  { chave: "perdido", nome: "Perdido", quadro: "comercial", bloco: "fim", cor: "bg-red-500" },
];

export const NOMES_BLOCO: Record<Bloco, string> = {
  lista: "Lista",
  cadencia: "Cadência",
  funil: "Funil",
  fim: "Resultado",
};

const POR_CHAVE = new Map(ETAPAS.map((e) => [e.chave, e]));

export function infoEtapa(etapa: Etapa): EtapaInfo {
  const info = POR_CHAVE.get(etapa);
  if (!info) throw new Error(`Etapa desconhecida: ${etapa}`);
  return info;
}

export function ehEtapa(valor: string): valor is Etapa {
  return POR_CHAVE.has(valor as Etapa);
}

export function etapasDoQuadro(quadro: Quadro): EtapaInfo[] {
  return ETAPAS.filter((e) => e.quadro === quadro);
}

/** Etapas de saída: sempre pedem motivo. */
export const PEDEM_MOTIVO = new Set<Etapa>(["descartado", "perdido"]);

/** Motivos de descarte. "Outro" pede texto livre. */
export const MOTIVOS_DESCARTE = [
  "Sem resposta na cadência",
  "Pediu para não ser contatado",
  "Fora do perfil",
  "Sem verba para investir",
  "Já tem agência",
  "Respondeu sem interesse",
  "Escolheu outra agência",
  "Outro",
] as const;

export type MotivoDescarte = (typeof MOTIVOS_DESCARTE)[number];

/** Motivo que trava o lead para sempre: nunca volta para a abordagem. */
export const MOTIVO_NAO_CONTATAR: MotivoDescarte = "Pediu para não ser contatado";

/** Dias até o lead descartado poder voltar para a Lista, por motivo. */
export function diasParaVoltar(motivo: MotivoDescarte): number | null {
  if (motivo === MOTIVO_NAO_CONTATAR) return null;
  if (motivo === "Fora do perfil") return null;
  return 90;
}

export interface LeadParaMover {
  etapa: Etapa;
  naoContatar: boolean;
}

export interface PedidoDeMudanca {
  para: Etapa;
  motivoDescarte?: MotivoDescarte;
  /** texto quando o motivo é "Outro" */
  motivoTexto?: string;
}

export type ResultadoMudanca = { ok: true } | { ok: false; erro: string };

/** Etapas por onde passa a abordagem: a fila que manda mensagem. */
const ABORDAGEM = new Set<Etapa>(ETAPAS.filter((e) => e.bloco === "cadencia").map((e) => e.chave));

/**
 * A mudança pode acontecer? Regras:
 * - mover para a mesma etapa não é mudança;
 * - lead "não contatar" nunca volta para a Lista nem para a cadência (LGPD);
 * - Descartado e Perdido exigem motivo, e "Outro" exige texto.
 */
export function validarMudanca(lead: LeadParaMover, pedido: PedidoDeMudanca): ResultadoMudanca {
  if (lead.etapa === pedido.para) return { ok: false, erro: "O lead já está nessa etapa." };

  if (lead.naoContatar && (pedido.para === "lista" || ABORDAGEM.has(pedido.para))) {
    return {
      ok: false,
      erro: "Este lead pediu para não ser contatado. Ele não pode voltar para a abordagem.",
    };
  }

  if (PEDEM_MOTIVO.has(pedido.para)) {
    if (!pedido.motivoDescarte) return { ok: false, erro: "Escolha o motivo." };
    if (pedido.motivoDescarte === "Outro" && !pedido.motivoTexto?.trim()) {
      return { ok: false, erro: "Escreva o motivo." };
    }
  }

  return { ok: true };
}

/** Próximo toque da cadência, ou Descartado quando acabou. Só vale na cadência. */
export function proximoToque(etapa: Etapa): Etapa | null {
  if (etapa !== "lista" && !ABORDAGEM.has(etapa)) return null;
  const i = ETAPAS.findIndex((e) => e.chave === etapa);
  const prox = ETAPAS[i + 1];
  // depois do último toque vem Descartado (sem resposta na cadência)
  return prox && prox.bloco === "cadencia" ? prox.chave : "descartado";
}
