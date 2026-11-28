/**
 * Testes das regras de mudança de etapa do pipeline.
 */
import { describe, expect, it } from "vitest";
import {
  diasParaVoltar,
  ehEtapa,
  ETAPAS,
  etapasDoQuadro,
  proximoToque,
  validarMudanca,
} from "./etapas";

describe("ETAPAS", () => {
  it("segue a ordem da cadência combinada", () => {
    expect(ETAPAS.filter((e) => e.bloco === "cadencia").map((e) => e.chave)).toEqual([
      "email_1",
      "whatsapp_1",
      "ligacao",
      "email_2",
      "whatsapp_2",
    ]);
  });

  it("reconhece só etapas existentes", () => {
    expect(ehEtapa("ligacao")).toBe(true);
    expect(ehEtapa("em_conversa")).toBe(false);
  });
});

describe("validarMudanca", () => {
  const livre = { etapa: "lista" as const, naoContatar: false };

  it("aceita pular da cadência direto para Reunião marcada", () => {
    expect(
      validarMudanca({ etapa: "whatsapp_1", naoContatar: false }, { para: "reuniao_marcada" }),
    ).toEqual({ ok: true });
  });

  it("recusa mover para a mesma etapa", () => {
    expect(validarMudanca(livre, { para: "lista" }).ok).toBe(false);
  });

  it("exige motivo para descartar", () => {
    expect(validarMudanca(livre, { para: "descartado" }).ok).toBe(false);
    expect(
      validarMudanca(livre, { para: "descartado", motivoDescarte: "Sem resposta na cadência" }),
    ).toEqual({ ok: true });
  });

  it("exige texto quando o motivo é Outro", () => {
    expect(validarMudanca(livre, { para: "descartado", motivoDescarte: "Outro" }).ok).toBe(false);
    expect(
      validarMudanca(livre, { para: "descartado", motivoDescarte: "Outro", motivoTexto: "Fechou" }),
    ).toEqual({ ok: true });
  });

  it("nunca devolve lead não contatar para a abordagem", () => {
    const travado = { etapa: "descartado" as const, naoContatar: true };
    expect(validarMudanca(travado, { para: "lista" }).ok).toBe(false);
    expect(validarMudanca(travado, { para: "email_2" }).ok).toBe(false);
    expect(validarMudanca(travado, { para: "whatsapp_1" }).ok).toBe(false);
  });

  it("deixa lead não contatar seguir no funil se ele mesmo procurou a MIDIE", () => {
    const travado = { etapa: "descartado" as const, naoContatar: true };
    expect(validarMudanca(travado, { para: "reuniao_marcada" })).toEqual({ ok: true });
  });
});

describe("proximoToque", () => {
  it("anda pela cadência e termina em Descartado", () => {
    expect(proximoToque("lista")).toBe("email_1");
    expect(proximoToque("email_1")).toBe("whatsapp_1");
    expect(proximoToque("ligacao")).toBe("email_2");
    expect(proximoToque("whatsapp_2")).toBe("descartado");
  });

  it("não vale fora da cadência", () => {
    expect(proximoToque("reuniao_marcada")).toBeNull();
    expect(proximoToque("descartado")).toBeNull();
  });
});

describe("diasParaVoltar", () => {
  it("dá 90 dias para quem não respondeu", () => {
    expect(diasParaVoltar("Sem resposta na cadência")).toBe(90);
  });

  it("nunca devolve quem pediu para sair", () => {
    expect(diasParaVoltar("Pediu para não ser contatado")).toBeNull();
  });
});

describe("quadros", () => {
  it("Outbound tem os prospects e o Comercial tem os leads", () => {
    expect(etapasDoQuadro("outbound").map((e) => e.chave)).toEqual([
      "lista",
      "email_1",
      "whatsapp_1",
      "ligacao",
      "email_2",
      "whatsapp_2",
      "descartado",
    ]);
    expect(etapasDoQuadro("comercial").map((e) => e.chave)).toEqual([
      "novo_lead",
      "reuniao_marcada",
      "diagnostico_feito",
      "proposta_enviada",
      "negociacao",
      "fechado",
      "perdido",
    ]);
  });

  it("resposta positiva leva da cadência para Novo lead", () => {
    expect(validarMudanca({ etapa: "email_1", naoContatar: false }, { para: "novo_lead" })).toEqual(
      {
        ok: true,
      },
    );
  });

  it("Perdido também exige motivo", () => {
    const lead = { etapa: "negociacao" as const, naoContatar: false };
    expect(validarMudanca(lead, { para: "perdido" }).ok).toBe(false);
    expect(
      validarMudanca(lead, { para: "perdido", motivoDescarte: "Escolheu outra agência" }),
    ).toEqual({
      ok: true,
    });
  });
});
