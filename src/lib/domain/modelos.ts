/**
 * Modelos de e-mail em rotação: variáveis do texto, qual toque o lead está
 * recebendo, qual modelo usar agora e as estatísticas de cada modelo. Sem
 * banco, para testar.
 */

export type Toque = "email_1" | "email_2";
export const TOQUES: readonly Toque[] = ["email_1", "email_2"];
export const NOME_TOQUE: Record<Toque, string> = { email_1: "E-mail 1", email_2: "E-mail 2" };
export const MAX_ATIVOS_POR_TOQUE = 3;

/** Variáveis que o modelo pode usar, com o que cada uma vira. */
export const VARIAVEIS = {
  decisor: "nome do decisor",
  primeiro_nome: "primeiro nome do decisor",
  rede: "nome da rede",
  segmento: "segmento",
  cidade: "cidade da sede",
  uf: "UF da sede",
  unidades: "número de unidades",
  link_whatsapp: "link do WhatsApp comercial, com o nome da rede na mensagem",
} as const;

export type Variavel = keyof typeof VARIAVEIS;

export type DadosDoLead = {
  decisor: string | null;
  rede: string;
  segmento: string | null;
  cidade: string | null;
  uf: string | null;
  unidades: number | null;
  /** número do WhatsApp comercial (só dígitos, com 55); sem ele não há link */
  whatsappComercial?: string | null;
};

/** Mensagem que já vem escrita quando a pessoa clica no link do WhatsApp. */
export function mensagemWhatsapp(rede: string): string {
  return `Oi! Sou da ${rede.trim()} e gostaria de gerar mais leads qualificados para minha empresa.`;
}

/**
 * Link wa.me para o WhatsApp comercial, com a mensagem pronta. O nome da
 * rede vai na mensagem para o Nathan saber de qual lead é o "Oi!" que chegou.
 */
export function linkWhatsappComercial(numero: string | null | undefined, rede: string): string {
  const digitos = (numero ?? "").replace(/\D/g, "");
  if (digitos.length < 12) return "";
  return `https://wa.me/${digitos}?text=${encodeURIComponent(mensagemWhatsapp(rede))}`;
}

/**
 * Variáveis que, vazias, quebram a frase ("já tem  unidades"). Faltando
 * alguma no lead, a rotação pula o modelo. Decisor e primeiro nome ficam de
 * fora: sem eles o texto vira "Olá!", que funciona.
 */
const OBRIGATORIAS = new Set<Variavel>(["segmento", "cidade", "uf", "unidades", "link_whatsapp"]);

/** Variáveis obrigatórias que o modelo usa e o lead não tem. */
export function dadosQueFaltam(textos: string[], lead: DadosDoLead): Variavel[] {
  const faltam = new Set<Variavel>();
  for (const t of textos) {
    for (const m of t.matchAll(PADRAO)) {
      const v = m[1] as Variavel;
      if (OBRIGATORIAS.has(v) && !valor(v, lead)) faltam.add(v);
    }
  }
  return [...faltam];
}

const PADRAO = /\{\{\s*([a-z_]+)\s*\}\}/g;

/** Variáveis usadas que não existem (erro de digitação no modelo). */
export function variaveisDesconhecidas(texto: string): string[] {
  const desconhecidas = new Set<string>();
  for (const m of texto.matchAll(PADRAO)) {
    if (!(m[1]! in VARIAVEIS)) desconhecidas.add(m[1]!);
  }
  return [...desconhecidas];
}

/**
 * O segmento entra no meio da frase ("expandindo em sorveteria"), mas o
 * Frank grava com maiúscula ("Sorveteria"). Sigla fica como está ("TI").
 */
function minusculaNoInicio(t: string): string {
  const primeira = t.split(/\s/)[0] ?? "";
  if (primeira.length > 1 && primeira === primeira.toUpperCase()) return t;
  return t.charAt(0).toLowerCase() + t.slice(1);
}

function valor(v: Variavel, l: DadosDoLead): string {
  switch (v) {
    case "decisor":
      return l.decisor?.trim() ?? "";
    case "primeiro_nome":
      return l.decisor?.trim().split(/\s+/)[0] ?? "";
    case "rede":
      return l.rede.trim();
    case "segmento":
      return minusculaNoInicio(l.segmento?.trim() ?? "");
    case "cidade":
      return l.cidade?.trim() ?? "";
    case "uf":
      return l.uf?.trim() ?? "";
    case "unidades":
      return l.unidades != null ? String(l.unidades) : "";
    case "link_whatsapp":
      return linkWhatsappComercial(l.whatsappComercial, l.rede);
  }
}

/**
 * Troca as variáveis pelos dados do lead. Variável sem dado vira vazio, e a
 * pontuação que sobra é arrumada: "Olá, {{primeiro_nome}}!" sem decisor vira
 * "Olá!", e não "Olá, !".
 */
export function preencher(texto: string, lead: DadosDoLead): string {
  return texto
    .replace(PADRAO, (_, nome: string) => (nome in VARIAVEIS ? valor(nome as Variavel, lead) : ""))
    .replace(/[ \t]+([,.!?;:])/g, "$1")
    .replace(/,([!?.])/g, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]+\n/g, "\n");
}

export type EntradaModelo = { nome?: unknown; toque?: unknown; assunto?: unknown; corpo?: unknown };

/** Confere um modelo novo ou editado. `novo` exige todos os campos. */
export function validarModelo(e: EntradaModelo, novo: boolean): string[] {
  const erros: string[] = [];
  const texto = (k: "nome" | "assunto" | "corpo", max: number) => {
    const v = e[k];
    if (v === undefined && !novo) return;
    if (typeof v !== "string" || !v.trim()) erros.push(`${k} é obrigatório.`);
    else if (v.length > max) erros.push(`${k} passa de ${max} caracteres.`);
  };
  texto("nome", 80);
  texto("assunto", 200);
  texto("corpo", 10_000);
  if (typeof e.assunto === "string" && /[\r\n]/.test(e.assunto)) {
    erros.push("assunto não pode ter quebra de linha.");
  }
  if ((novo || e.toque !== undefined) && !TOQUES.includes(e.toque as Toque)) {
    erros.push('toque precisa ser "email_1" ou "email_2".');
  }
  for (const k of ["assunto", "corpo"] as const) {
    const v = e[k];
    if (typeof v === "string") {
      const d = variaveisDesconhecidas(v);
      if (d.length) {
        erros.push(
          `Variável desconhecida em ${k}: ${d.map((x) => `{{${x}}}`).join(", ")}. ` +
            `Use: ${Object.keys(VARIAVEIS)
              .map((x) => `{{${x}}}`)
              .join(", ")}.`,
        );
      }
    }
  }
  return erros;
}

/** Primeiro e-mail da cadência é o E-mail 1; daí em diante, o E-mail 2. */
export function toqueDoLead(emailsJaEnviados: number): Toque {
  return emailsJaEnviados === 0 ? "email_1" : "email_2";
}

export type ModeloParaRotacao = { id: string; criadoEm: string; enviados: number };

/**
 * Próximo modelo da rotação: o ativo com menos envios (assim todos recebem
 * a mesma quantidade e a comparação é justa); empate fica com o mais antigo.
 */
export function proximoDaRotacao(modelos: ModeloParaRotacao[]): string | null {
  const ordenados = [...modelos].sort(
    (a, b) =>
      a.enviados - b.enviados || a.criadoEm.localeCompare(b.criadoEm) || a.id.localeCompare(b.id),
  );
  return ordenados[0]?.id ?? null;
}

export type EnvioParaEstatistica = { id: string; modeloId: string | null; leadId: string | null };
export type RespostaParaEstatistica = { respondeA: string | null; pediuSaida: boolean };

export type EstatisticaModelo = {
  modeloId: string;
  enviados: number;
  /** e-mails deste modelo que receberam pelo menos uma resposta */
  respondidos: number;
  /** respondidos sobre enviados, em %, ou null sem envio */
  taxaResposta: number | null;
  /** leads que receberam este modelo e hoje estão no Comercial */
  viraramLead: number;
  pediramSaida: number;
};

/**
 * Números de cada modelo. Uma resposta conta para o e-mail que ela
 * respondeu; várias respostas ao mesmo e-mail contam uma vez. "Viraram lead"
 * olha o lead: recebeu o modelo e está no Comercial.
 */
export function estatisticasDosModelos(
  modelos: string[],
  envios: EnvioParaEstatistica[],
  respostas: RespostaParaEstatistica[],
  leadsNoComercial: Set<string>,
): EstatisticaModelo[] {
  const respondidos = new Set<string>();
  const saidas = new Set<string>();
  for (const r of respostas) {
    if (!r.respondeA) continue;
    respondidos.add(r.respondeA);
    if (r.pediuSaida) saidas.add(r.respondeA);
  }
  return modelos.map((modeloId) => {
    const meus = envios.filter((e) => e.modeloId === modeloId);
    const r = meus.filter((e) => respondidos.has(e.id)).length;
    const leads = new Set(meus.map((e) => e.leadId).filter((x): x is string => Boolean(x)));
    return {
      modeloId,
      enviados: meus.length,
      respondidos: r,
      taxaResposta: meus.length ? Math.round((r / meus.length) * 100) : null,
      viraramLead: [...leads].filter((l) => leadsNoComercial.has(l)).length,
      pediramSaida: meus.filter((e) => saidas.has(e.id)).length,
    };
  });
}
