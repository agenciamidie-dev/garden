/**
 * Testes da conversão entre a linha do banco e o Lead.
 */
import { describe, expect, it } from "vitest";
import { linhaParaHistorico, linhaParaLead, mudancaParaLinha } from "./mapa";

const linha = {
  id: "a1",
  rede: "Rede",
  segmento: null,
  cidade: "Recife",
  uf: "PE",
  unidades: 12,
  anuncia_franquia: true,
  nota: 80,
  funil: "prospeccao",
  etapa: "email_1",
  etapa_desde: "2026-11-28T10:00:00+00:00",
  criado_por: "Frank",
  criado_em: "2026-11-28T10:00:00+00:00",
  nao_contatar: false,
};

describe("linhaParaLead", () => {
  it("converte e preenche vazios", () => {
    const l = linhaParaLead(linha);
    expect(l.etapa).toBe("email_1");
    expect(l.segmento).toBe("");
    expect(l.site).toBeNull();
    expect(l.unidades).toBe(12);
  });
  it("recusa etapa que a tela não conhece", () => {
    expect(() => linhaParaLead({ ...linha, etapa: "em_conversa" })).toThrow();
  });
});

describe("mudancaParaLinha", () => {
  it("leva quem moveu para o gatilho do histórico", () => {
    const r = mudancaParaLinha(linhaParaLead(linha), "Nathan");
    expect(r).toMatchObject({ etapa: "email_1", etapa_alterada_por: "Nathan" });
  });
});

describe("linhaParaHistorico", () => {
  it("aceita a entrada sem etapa de origem", () => {
    const h = linhaParaHistorico({ lead_id: "a1", de: null, para: "lista", por: "Frank", em: "x" });
    expect(h.de).toBeNull();
    expect(h.para).toBe("lista");
  });
});
