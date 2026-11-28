/**
 * Testes da normalização usada na regra de não duplicar.
 */
import { describe, expect, it } from "vitest";
import { normalizarDominio, normalizarTexto } from "./duplicados";

describe("normalizarTexto", () => {
  it("tira acento, caixa e pontuação", () => {
    expect(normalizarTexto("Rede Açaí & Cia.")).toBe("rede acai cia");
    expect(normalizarTexto("  REDE   açaí ")).toBe("rede acai");
  });
  it("vazio vira null", () => {
    expect(normalizarTexto("  !! ")).toBeNull();
    expect(normalizarTexto(null)).toBeNull();
  });
});

describe("normalizarDominio", () => {
  it("fica só com o domínio", () => {
    expect(normalizarDominio("https://www.Rede.com.br/franquia?x=1")).toBe("rede.com.br");
    expect(normalizarDominio("rede.com.br")).toBe("rede.com.br");
    expect(normalizarDominio("http://rede.com.br:8080")).toBe("rede.com.br");
  });
  it("vazio vira null", () => {
    expect(normalizarDominio("")).toBeNull();
    expect(normalizarDominio(undefined)).toBeNull();
  });
});
