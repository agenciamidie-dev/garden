/**
 * Duas armadilhas do Supabase que cortam dados EM SILÊNCIO (sem erro):
 *
 * 1. Toda consulta devolve no máximo 1.000 linhas, mesmo com `.limit(10000)`
 *    ou `.range(0, 9999)`. O que passa disso simplesmente não vem.
 *    → use `buscarTodas`, que busca de mil em mil até acabar.
 *
 * 2. `.in("coluna", ids)` vai na URL. Com algumas centenas de ids a URL fica
 *    grande demais e a consulta falha.
 *    → use `emLotes`, que divide os ids em grupos.
 *
 * Regra prática: consulta que pode passar de mil linhas, ou `.in()` com uma
 * lista que cresce com o número de leads/conversas, passa por aqui.
 */

export const LINHAS_POR_PAGINA = 1000;
export const IDS_POR_LOTE = 150;

type Pagina<T> = PromiseLike<{ data: T[] | null; error: unknown }>;

/**
 * Busca página a página até a última. `buscar(de, ate)` deve montar a
 * consulta com `.range(de, ate)` e uma ordem estável (`.order(...)`), senão
 * as páginas podem repetir ou pular linhas.
 */
export async function buscarTodas<T>(buscar: (de: number, ate: number) => Pagina<T>): Promise<T[]> {
  const out: T[] = [];
  for (let de = 0; ; de += LINHAS_POR_PAGINA) {
    const { data, error } = await buscar(de, de + LINHAS_POR_PAGINA - 1);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < LINHAS_POR_PAGINA) return out;
  }
}

/** Roda `buscar` para cada grupo de ids e junta os resultados. */
export async function emLotes<T>(
  ids: readonly string[],
  buscar: (lote: string[]) => Promise<T[]>,
  tamanho = IDS_POR_LOTE,
): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += tamanho) {
    out.push(...(await buscar(ids.slice(i, i + tamanho))));
  }
  return out;
}
