/**
 * Contas do Dashboard, separadas da tela para dar para testar. Base copiada
 * do Painel do MIDIE360 e adaptada ao funil de prospecção do Garden.
 */
import type { Etapa } from "./etapas";

const TZ = "America/Sao_Paulo";

/** "2026-11-11" no fuso de Brasília. */
export function dayKey(date: Date, timeZone: string = TZ): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** "Bom dia" / "Boa tarde" / "Boa noite" pela hora de Brasília. */
export function greeting(now: Date = new Date(), timeZone: string = TZ): string {
  const hora = Number(
    new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", hourCycle: "h23" }).format(now),
  );
  if (hora >= 5 && hora < 12) return "Bom dia";
  if (hora >= 12 && hora < 18) return "Boa tarde";
  return "Boa noite";
}

export type DailyCount = { day: string; count: number };

/**
 * Leads por dia nos últimos `days` dias (incluindo hoje), com zero nos dias
 * sem nenhum: um gráfico que pula dia vazio mente sobre o ritmo.
 */
export function dailyCounts(
  createdAts: string[],
  days: number,
  now: Date = new Date(),
  timeZone: string = TZ,
): DailyCount[] {
  const porDia = new Map<string, number>();
  for (const iso of createdAts) {
    const k = dayKey(new Date(iso), timeZone);
    porDia.set(k, (porDia.get(k) ?? 0) + 1);
  }
  const out: DailyCount[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86_400_000);
    const k = dayKey(d, timeZone);
    out.push({ day: k, count: porDia.get(k) ?? 0 });
  }
  return out;
}

/** Variação percentual inteira; null quando não há base para comparar. */
export function percentChange(atual: number, anterior: number): number | null {
  if (anterior === 0) return null;
  return Math.round(((atual - anterior) / anterior) * 100);
}

/** Início do mês corrente em Brasília, em ISO (o Brasil não tem horário de verão: -03:00). */
export function monthStartIso(now: Date = new Date(), timeZone: string = TZ): string {
  return `${dayKey(now, timeZone).slice(0, 7)}-01T00:00:00-03:00`;
}

const ABORDAGEM = new Set<Etapa>(["email_1", "whatsapp_1", "ligacao", "email_2", "whatsapp_2"]);
const COM_PROPOSTA = new Set<Etapa>(["proposta_enviada", "negociacao", "fechado"]);

export type MonthFunnel = {
  entraram: number;
  abordados: number;
  /** viraram lead: entraram no Comercial (Novo lead ou além) */
  leads: number;
  proposta: number;
  fechados: number;
  descartados: number;
  perdidos: number;
};

/**
 * Resultado do mês: quantos prospects entraram e quantas redes chegaram em
 * cada marco *dentro do mês* (pelo histórico de etapas). Conta rede, não
 * movimento: quem foi e voltou conta uma vez. Quem pulou etapa conta nas
 * anteriores também (quem fechou também virou lead e foi abordado), para o
 * funil nunca ter uma barra maior que a anterior por causa de atalho.
 * Descartado e Perdido são saídas, contadas à parte.
 */
export function monthFunnel(
  entraram: number,
  movimentos: { lead_id: string; para: string }[],
): MonthFunnel {
  const abordados = new Set<string>();
  const leads = new Set<string>();
  const proposta = new Set<string>();
  const fechados = new Set<string>();
  const descartados = new Set<string>();
  const perdidos = new Set<string>();
  for (const m of movimentos) {
    const para = m.para as Etapa;
    if (para === "descartado") {
      descartados.add(m.lead_id);
      continue;
    }
    if (para === "perdido") {
      perdidos.add(m.lead_id);
      continue;
    }
    const lead = ETAPAS_DE_LEAD.has(para);
    if (ABORDAGEM.has(para) || lead) abordados.add(m.lead_id);
    if (lead) leads.add(m.lead_id);
    if (COM_PROPOSTA.has(para)) proposta.add(m.lead_id);
    if (para === "fechado") fechados.add(m.lead_id);
  }
  return {
    entraram,
    abordados: abordados.size,
    leads: leads.size,
    proposta: proposta.size,
    fechados: fechados.size,
    descartados: descartados.size,
    perdidos: perdidos.size,
  };
}

/** Porcentagem inteira de `parte` sobre `todo`; null sem base. */
export function rate(parte: number, todo: number): number | null {
  if (todo === 0) return null;
  return Math.round((parte / todo) * 100);
}

/**
 * Etapas em que a rede já é lead: demonstrou interesse (está no quadro
 * Comercial). Quem está na Lista ou na cadência ainda é prospect: foi achado
 * pelo Frank ou recebeu mensagem, mas não mostrou interesse. Perdido fica de
 * fora: quem perdemos já contou quando entrou no Comercial.
 */
export const ETAPAS_DE_LEAD = new Set<Etapa>([
  "novo_lead",
  "reuniao_marcada",
  "diagnostico_feito",
  "proposta_enviada",
  "negociacao",
  "fechado",
]);

/**
 * Quando cada rede virou lead pela primeira vez (primeira entrada numa
 * etapa de lead no histórico). Quem sai e volta não vira lead de novo.
 */
export function viraramLead(movimentos: { lead_id: string; para: string; em: string }[]): string[] {
  const primeira = new Map<string, string>();
  for (const m of movimentos) {
    if (!ETAPAS_DE_LEAD.has(m.para as Etapa)) continue;
    const atual = primeira.get(m.lead_id);
    if (!atual || m.em < atual) primeira.set(m.lead_id, m.em);
  }
  return [...primeira.values()];
}
