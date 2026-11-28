/**
 * Testes da validação do que os agentes mandam.
 */
import { describe, expect, it } from "vitest";
import { ehTipoAtividade, lerApelido, lerEtapa, lerLimite, validarCampos } from "./entrada-lead";

describe("validarCampos", () => {
  it("aceita lead novo e limpa os textos", () => {
    const r = validarCampos(
      { rede: "  Rede X ", uf: "sp", unidades: 40, nota: 85, anuncia_franquia: true, site: "" },
      true,
    );
    expect(r).toEqual({
      ok: true,
      linha: {
        rede: "Rede X",
        uf: "SP",
        unidades: 40,
        nota: 85,
        anuncia_franquia: true,
        site: null,
      },
    });
  });

  it("exige a rede no lead novo", () => {
    const r = validarCampos({ segmento: "Pet" }, true);
    expect(r.ok).toBe(false);
  });

  it("na atualização aceita só o que veio", () => {
    expect(validarCampos({ nota: 70 }, false)).toEqual({ ok: true, linha: { nota: 70 } });
  });

  it("junta todos os erros", () => {
    const r = validarCampos(
      { rede: "X", nota: 150, uf: "São Paulo", unidades: -1, cor: "azul" },
      true,
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erros).toHaveLength(4);
  });

  it("recusa o que não é objeto", () => {
    expect(validarCampos([], true).ok).toBe(false);
    expect(validarCampos(null, true).ok).toBe(false);
  });

  it("recusa etapa no meio dos campos (etapa muda por mover_etapa)", () => {
    expect(validarCampos({ rede: "X", etapa: "fechado" }, true).ok).toBe(false);
  });
});

describe("leituras", () => {
  it("lerEtapa só aceita etapa existente", () => {
    expect(lerEtapa("email_1")).toBe("email_1");
    expect(lerEtapa("em_conversa")).toBeNull();
  });
  it("lerLimite fica entre 1 e 200", () => {
    expect(lerLimite(undefined)).toBe(50);
    expect(lerLimite("10")).toBe(10);
    expect(lerLimite(999)).toBe(200);
    expect(lerLimite(0)).toBe(50);
  });
  it("tipos de atividade", () => {
    expect(ehTipoAtividade("ligacao")).toBe(true);
    expect(ehTipoAtividade("visita")).toBe(false);
  });
});

describe("lerApelido", () => {
  it("aceita nome simples", () => {
    expect(lerApelido(" Frank ")).toBe("Frank");
    expect(lerApelido("Agente de e-mail")).toBe("Agente de e-mail");
  });
  it("recusa vazio, longo ou com símbolos", () => {
    expect(lerApelido("")).toBeNull();
    expect(lerApelido(null)).toBeNull();
    expect(lerApelido("x".repeat(41))).toBeNull();
    expect(lerApelido("<script>")).toBeNull();
  });
});
