/**
 * Validação do que os agentes mandam para criar ou atualizar um lead.
 *
 * Os agentes (Frank e os outros) escrevem os campos em snake_case, com os
 * mesmos nomes das colunas do banco. Aqui só a regra, sem banco: limpa os
 * textos, confere tipos e faixas e devolve a linha pronta para gravar, ou a
 * lista de erros em português para o agente corrigir.
 */
import { ehEtapa, type Etapa } from "./etapas";

const TEXTOS = [
  "rede",
  "segmento",
  "cidade",
  "investimento_franqueado",
  "link_anuncio",
  "site",
  "pagina_franquia",
  "whatsapp",
  "email_expansao",
  "decisor",
  "cargo",
  "motivo_nota",
  "fonte",
  "funil",
  "proximo_passo",
] as const;

/** Campos que o agente pode mandar (a etapa vai separada, por `mover_etapa`). */
export const CAMPOS_LEAD = [
  ...TEXTOS,
  "uf",
  "unidades",
  "anuncia_franquia",
  "nota",
  "proximo_passo_em",
] as const;

export type Linha = Record<string, string | number | boolean | null>;
export type Resultado = { ok: true; linha: Linha } | { ok: false; erros: string[] };

const LIMITE_TEXTO = 2000;

/**
 * Valida os campos enviados. `novo` exige o nome da rede; na atualização só
 * entra o que veio. Campo desconhecido vira erro, para o agente não achar
 * que gravou algo que foi ignorado.
 */
export function validarCampos(entrada: unknown, novo: boolean): Resultado {
  if (typeof entrada !== "object" || entrada === null || Array.isArray(entrada)) {
    return { ok: false, erros: ["Envie um objeto JSON com os campos do lead."] };
  }
  const e = entrada as Record<string, unknown>;
  const erros: string[] = [];
  const linha: Linha = {};
  const permitidos = new Set<string>(CAMPOS_LEAD);

  for (const k of Object.keys(e)) {
    if (!permitidos.has(k)) erros.push(`Campo desconhecido: ${k}.`);
  }

  for (const k of TEXTOS) {
    if (!(k in e)) continue;
    const v = e[k];
    if (v === null || v === "") {
      linha[k] = null;
    } else if (typeof v === "string") {
      const t = v.trim();
      if (t.length > LIMITE_TEXTO) erros.push(`${k} passa de ${LIMITE_TEXTO} caracteres.`);
      linha[k] = t || null;
    } else {
      erros.push(`${k} precisa ser texto.`);
    }
  }

  if ("uf" in e) {
    const v = e.uf;
    if (v === null || v === "") linha.uf = null;
    else if (typeof v === "string" && /^[a-z]{2}$/i.test(v.trim()))
      linha.uf = v.trim().toUpperCase();
    else erros.push("uf precisa ter 2 letras (ex.: SP).");
  }

  if ("unidades" in e) {
    const v = e.unidades;
    if (v === null) linha.unidades = null;
    else if (typeof v === "number" && Number.isInteger(v) && v >= 0) linha.unidades = v;
    else erros.push("unidades precisa ser um número inteiro (0 ou mais).");
  }

  if ("nota" in e) {
    const v = e.nota;
    if (v === null) linha.nota = null;
    else if (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 100) linha.nota = v;
    else erros.push("nota precisa ser um número inteiro de 0 a 100.");
  }

  if ("anuncia_franquia" in e) {
    if (typeof e.anuncia_franquia === "boolean") linha.anuncia_franquia = e.anuncia_franquia;
    else erros.push("anuncia_franquia precisa ser true ou false.");
  }

  if ("proximo_passo_em" in e) {
    const v = e.proximo_passo_em;
    if (v === null || v === "") linha.proximo_passo_em = null;
    else if (typeof v === "string" && !Number.isNaN(Date.parse(v))) linha.proximo_passo_em = v;
    else erros.push("proximo_passo_em precisa ser uma data (ex.: 2026-12-01T10:00:00-03:00).");
  }

  if (novo && !linha.rede) erros.push("rede (nome da franqueadora) é obrigatório.");
  if (!novo && "rede" in linha && !linha.rede) erros.push("rede não pode ficar vazio.");

  return erros.length ? { ok: false, erros } : { ok: true, linha };
}

/** Etapa enviada pelo agente, já conferida. */
export function lerEtapa(v: unknown): Etapa | null {
  return typeof v === "string" && ehEtapa(v) ? v : null;
}

export const TIPOS_ATIVIDADE = [
  "email_enviado",
  "email_recebido",
  "whatsapp_enviado",
  "whatsapp_recebido",
  "ligacao",
  "nota",
  "automatico",
] as const;

export type TipoAtividade = (typeof TIPOS_ATIVIDADE)[number];

export function ehTipoAtividade(v: unknown): v is TipoAtividade {
  return typeof v === "string" && (TIPOS_ATIVIDADE as readonly string[]).includes(v);
}

/** Limite de leads por consulta: entre 1 e 200, padrão 50. */
export function lerLimite(v: unknown): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n) || n < 1) return 50;
  return Math.min(200, Math.floor(n));
}

/**
 * Nome que o agente diz ter (`?agente=` ou cabeçalho `x-agente`). Todos os
 * agentes usam a mesma chave; este nome só serve para o histórico mostrar
 * quem fez o quê. Só letras, números, espaço, ponto, hífen e sublinhado,
 * até 40 caracteres; fora disso, vale o nome da chave.
 */
export function lerApelido(v: string | null | undefined): string | null {
  const t = (v ?? "").trim();
  return /^[\p{L}\p{N} ._-]{1,40}$/u.test(t) ? t : null;
}
