/**
 * Regras do e-mail de prospecção, sem banco e sem rede, para testar:
 * quem pode receber, o limite diário no horário de Brasília, o corpo com o
 * rodapé de descadastro, o pedido para sair numa resposta e a ligação da
 * resposta ao lead certo.
 */
import { dayKey } from "./dashboard";

export const ASSUNTO_MAX = 200;
export const CORPO_MAX = 10_000;

/** Rodapé de todo e-mail enviado (decisão do Nathan: boa prática de LGPD e entrega). */
export const RODAPE_SAIR = "Se não quiser receber mais e-mails, é só responder com SAIR.";

export type DestinoLead = {
  email_expansao: string | null;
  nao_contatar: boolean;
  etapa: string;
};

const EMAIL_VALIDO = /^[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]+$/;

/** O lead pode receber e-mail? Devolve o endereço ou o motivo da recusa. */
export function destinoDoLead(
  lead: DestinoLead,
): { ok: true; para: string } | { ok: false; erro: string } {
  if (lead.nao_contatar) return { ok: false, erro: "O lead está marcado como não contatar." };
  if (lead.etapa === "descartado") return { ok: false, erro: "O lead está em Descartado." };
  const para = (lead.email_expansao ?? "").trim();
  if (!para) return { ok: false, erro: "O lead não tem e-mail de expansão." };
  if (!EMAIL_VALIDO.test(para)) return { ok: false, erro: `E-mail de expansão inválido: ${para}` };
  return { ok: true, para };
}

/** Confere assunto e corpo que o agente mandou. */
export function validarMensagem(assunto: unknown, corpo: unknown): string[] {
  const erros: string[] = [];
  if (typeof assunto !== "string" || !assunto.trim()) erros.push("assunto é obrigatório.");
  else if (assunto.length > ASSUNTO_MAX) erros.push(`assunto passa de ${ASSUNTO_MAX} caracteres.`);
  else if (/[\r\n]/.test(assunto)) erros.push("assunto não pode ter quebra de linha.");
  if (typeof corpo !== "string" || !corpo.trim()) erros.push("corpo é obrigatório.");
  else if (corpo.length > CORPO_MAX) erros.push(`corpo passa de ${CORPO_MAX} caracteres.`);
  return erros;
}

/** Corpo final: o texto do agente e o rodapé de descadastro (sem repetir). */
export function corpoComRodape(corpo: string): string {
  const t = corpo.replace(/\r\n/g, "\n").trimEnd();
  return t.includes(RODAPE_SAIR) ? t : `${t}\n\n${RODAPE_SAIR}`;
}

/** Início do dia de hoje em Brasília, em ISO (o Brasil não tem horário de verão: -03:00). */
export function inicioDoDiaBrasilia(agora: Date = new Date()): string {
  return `${dayKey(agora)}T00:00:00-03:00`;
}

/** Quantos envios restam hoje. */
export function restantesHoje(enviadosHoje: number, limite: number): number {
  return Math.max(0, limite - enviadosHoje);
}

function normalizar(t: string): string {
  return t
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Só o que a pessoa escreveu: tira o e-mail original citado (linhas com ">"
 * e tudo depois de "Em ..., escreveu:" ou "On ... wrote:"). Sem isso, o
 * "responder com SAIR" do nosso rodapé citado contaria como pedido.
 */
export function textoSemCitacao(texto: string): string {
  const linhas = texto.replace(/\r\n/g, "\n").split("\n");
  const fim = linhas.findIndex((l) => {
    const t = l.trim();
    return (
      /^(em|on)\b.{0,200}\b(escreveu|wrote)\s*:?\s*$/i.test(t) ||
      /^-{2,}\s*(mensagem original|original message)/i.test(t) ||
      /^(de|from)\s*:\s*.+@/i.test(t)
    );
  });
  const proprias = fim >= 0 ? linhas.slice(0, fim) : linhas;
  return proprias
    .filter((l) => !l.trim().startsWith(">"))
    .join("\n")
    .trim();
}

/** Frases que valem em qualquer parte da resposta. */
const SAIDA_EM_QUALQUER_PARTE = [
  /\bnao tenho (nenhum )?interesse\b/,
  /\bnao (temos|tenho) interesse\b/,
  /\bsem interesse\b/,
  /\bremov(a|e|er|am)\b.{0,40}\b(email|e mail|lista|contato|cadastro)\b/,
  /\b(me |nos )?(tire|tira|retire|exclua|exclui)\b.{0,40}\b(lista|email|e mail|contato|cadastro)\b/,
  /\bnao (me|nos) (escreva|escrevam|mande|mandem|envie|enviem|procure|procurem)\b/,
  /\bnao quero (mais )?receber\b/,
  /\bdescadastr/,
  /\bunsubscribe\b/,
];

/** Palavras que só valem se forem quase a resposta inteira ("Sair", "Pare."). */
const SAIDA_CURTA = /^(por favor )?(sair|quero sair|pare|parar|stop|remover|remova)( por favor)?$/;

/**
 * A resposta pede para sair? Olha o assunto ("sair" é o que o
 * List-Unsubscribe manda) e o texto sem a citação. "Sair" solto só conta se
 * for a resposta toda: "vou sair de férias" é conversa normal.
 */
export function pediuParaSair(assunto: string, texto: string): boolean {
  const a = normalizar(assunto.replace(/^((re|res|enc|fw|fwd)\s*:\s*)+/i, ""));
  if (SAIDA_CURTA.test(a)) return true;
  const t = normalizar(textoSemCitacao(texto));
  if (SAIDA_CURTA.test(t)) return true;
  return SAIDA_EM_QUALQUER_PARTE.some((r) => r.test(t));
}

/** Message-IDs de um cabeçalho In-Reply-To ou References, sem os sinais < >. */
export function idsDoCabecalho(valor: string | string[] | null | undefined): string[] {
  const texto = Array.isArray(valor) ? valor.join(" ") : (valor ?? "");
  return [...texto.matchAll(/<([^<>\s]+)>/g)].map((m) => m[1]!).filter(Boolean);
}

export function semSinais(id: string): string {
  return id.trim().replace(/^</, "").replace(/>$/, "");
}

export type RespostaParaLigar = {
  inReplyTo: string | null;
  referencias: string | null;
  de: string;
};

/**
 * Lead da resposta: primeiro pelo e-mail original (In-Reply-To, depois
 * References, do mais novo para o mais antigo); senão pelo remetente igual
 * ao e-mail de expansão de um único lead. Remetente com mais de um lead fica
 * sem lead, para não registrar resposta na rede errada.
 */
export function ligarRespostaAoLead(
  r: RespostaParaLigar,
  leadPorMessageId: Map<string, string>,
  leadsPorEmail: Map<string, string[]>,
): { leadId: string; por: "message_id" | "remetente" } | null {
  const candidatos = [...idsDoCabecalho(r.inReplyTo), ...idsDoCabecalho(r.referencias).reverse()];
  for (const id of candidatos) {
    const lead = leadPorMessageId.get(semSinais(id));
    if (lead) return { leadId: lead, por: "message_id" };
  }
  const doRemetente = leadsPorEmail.get(r.de.trim().toLowerCase()) ?? [];
  if (doRemetente.length === 1) return { leadId: doRemetente[0]!, por: "remetente" };
  return null;
}

/**
 * Resposta automática (férias, "fora do escritório", aviso de sistema)? Usa
 * os cabeçalhos que esses e-mails trazem. Ela ainda vai para o histórico do
 * lead, mas não vale como pedido para sair.
 */
export function ehAutomatica(cabecalhos: {
  autoSubmitted?: string | null;
  precedence?: string | null;
  assunto?: string | null;
}): boolean {
  const auto = (cabecalhos.autoSubmitted ?? "").trim().toLowerCase();
  if (auto && auto !== "no") return true;
  if (/^(bulk|junk|list|auto_reply)$/i.test((cabecalhos.precedence ?? "").trim())) return true;
  return /^(resposta autom[aá]tica|automatic reply|auto[- ]?reply|out of office|fora do escrit[oó]rio)/i.test(
    (cabecalhos.assunto ?? "").trim(),
  );
}

/**
 * Limite diário que sobe sozinho (aquecimento do domínio): um degrau por
 * semana a partir de `inicio` (data de Brasília, "2026-11-28"). Depois do
 * último degrau, fica nele. Sem rampa configurada, vale o limite fixo.
 * Nunca passa de 100, o teto do Titan grátis para fora do domínio.
 */
export const TETO_TITAN = 100;

export function limiteDaRampa(
  degraus: number[],
  inicio: string | null,
  fixo: number,
  agora: Date = new Date(),
): number {
  const validos = degraus.filter((n) => Number.isInteger(n) && n >= 0);
  if (!inicio || !/^\d{4}-\d{2}-\d{2}$/.test(inicio) || !validos.length) {
    return Math.min(fixo, TETO_TITAN);
  }
  const hoje = Date.parse(`${dayKey(agora)}T00:00:00Z`);
  const comeco = Date.parse(`${inicio}T00:00:00Z`);
  const dias = Math.floor((hoje - comeco) / 86_400_000);
  if (dias < 0) return Math.min(validos[0]!, TETO_TITAN);
  const semana = Math.min(Math.floor(dias / 7), validos.length - 1);
  return Math.min(validos[semana]!, TETO_TITAN);
}
