/**
 * Regra de não duplicar: o mesmo domínio de site ou o mesmo nome de rede é
 * o mesmo lead. Igual às funções `normalizar_texto` e `normalizar_dominio`
 * do banco (migração inicial), que garantem a regra com índice único.
 */

const ACENTOS = "áàâãäéèêëíìîïóòôõöúùûüçñ";
const SEM_ACENTO = "aaaaaeeeeiiiiooooouuuucn";

/** "Rede Açaí & Cia." vira "rede acai cia". */
export function normalizarTexto(t: string | null | undefined): string | null {
  const minusculo = (t ?? "").toLowerCase();
  let s = "";
  for (const c of minusculo) {
    const i = ACENTOS.indexOf(c);
    s += i >= 0 ? SEM_ACENTO[i] : c;
  }
  const r = s.replace(/[^a-z0-9]+/g, " ").trim();
  return r || null;
}

/** "https://www.rede.com.br/franquia?x=1" vira "rede.com.br". */
export function normalizarDominio(url: string | null | undefined): string | null {
  const r = (url ?? "")
    .trim()
    .toLowerCase()
    .replace(/^[a-z]+:\/\//, "")
    .replace(/[/?#:].*$/, "")
    .replace(/^www\./, "");
  return r || null;
}
