/**
 * Testes da paginação e dos lotes de ids do Supabase.
 */
import { describe, expect, it } from "vitest";
import { buscarTodas, emLotes } from "./paginar";

describe("buscarTodas", () => {
  it("junta as páginas até a última incompleta", async () => {
    const dados = Array.from({ length: 2345 }, (_, i) => i);
    const chamadas: [number, number][] = [];
    const r = await buscarTodas(async (de, ate) => {
      chamadas.push([de, ate]);
      return { data: dados.slice(de, ate + 1), error: null };
    });
    expect(r).toHaveLength(2345);
    expect(chamadas).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });
  it("propaga o erro", async () => {
    await expect(buscarTodas(async () => ({ data: null, error: new Error("x") }))).rejects.toThrow(
      "x",
    );
  });
});

describe("emLotes", () => {
  it("divide os ids e junta", async () => {
    const ids = Array.from({ length: 320 }, (_, i) => String(i));
    const tamanhos: number[] = [];
    const r = await emLotes(ids, async (lote) => {
      tamanhos.push(lote.length);
      return lote;
    });
    expect(tamanhos).toEqual([150, 150, 20]);
    expect(r).toEqual(ids);
  });
});
