/**
 * Testes dos modelos de e-mail em rotação.
 */
import { describe, expect, it } from "vitest";
import {
  dadosQueFaltam,
  estatisticasDosModelos,
  linkWhatsappComercial,
  preencher,
  proximoDaRotacao,
  toqueDoLead,
  validarModelo,
  variaveisDesconhecidas,
} from "./modelos";

const lead = {
  decisor: "Ana Souza",
  rede: "Rede Exemplo",
  segmento: "Alimentação",
  cidade: "Recife",
  uf: "PE",
  unidades: 40,
};

describe("preencher", () => {
  it("troca as variáveis pelos dados do lead", () => {
    expect(
      preencher(
        "Olá, {{primeiro_nome}}! A {{rede}} tem {{unidades}} unidades em {{cidade}}/{{uf}}.",
        lead,
      ),
    ).toBe("Olá, Ana! A Rede Exemplo tem 40 unidades em Recife/PE.");
  });
  it("arruma a pontuação quando falta o dado", () => {
    expect(preencher("Olá, {{primeiro_nome}}!\nTudo bem?", { ...lead, decisor: null })).toBe(
      "Olá!\nTudo bem?",
    );
  });
  it("aceita espaço dentro das chaves", () => {
    expect(preencher("{{ rede }}", lead)).toBe("Rede Exemplo");
  });
});

describe("validarModelo", () => {
  const ok = { nome: "Curto", toque: "email_1", assunto: "Expansão da {{rede}}", corpo: "Olá" };
  it("aceita modelo certo", () => {
    expect(validarModelo(ok, true)).toEqual([]);
  });
  it("aponta variável com erro de digitação", () => {
    expect(variaveisDesconhecidas("Oi {{nome}} da {{rede}}")).toEqual(["nome"]);
    expect(validarModelo({ ...ok, corpo: "Oi {{nome}}" }, true)).toHaveLength(1);
  });
  it("exige toque válido e campos no modelo novo", () => {
    expect(validarModelo({ ...ok, toque: "email_3" }, true)).toHaveLength(1);
    expect(validarModelo({ nome: "X" }, true).length).toBeGreaterThan(1);
  });
  it("na edição aceita só o que veio", () => {
    expect(validarModelo({ assunto: "Novo assunto" }, false)).toEqual([]);
  });
});

describe("rotação", () => {
  it("primeiro e-mail é o toque 1; os seguintes, o toque 2", () => {
    expect(toqueDoLead(0)).toBe("email_1");
    expect(toqueDoLead(1)).toBe("email_2");
    expect(toqueDoLead(3)).toBe("email_2");
  });
  it("escolhe o menos usado e, no empate, o mais antigo", () => {
    expect(
      proximoDaRotacao([
        { id: "a", criadoEm: "2026-11-01", enviados: 5 },
        { id: "b", criadoEm: "2026-11-03", enviados: 4 },
        { id: "c", criadoEm: "2026-11-02", enviados: 4 },
      ]),
    ).toBe("c");
    expect(proximoDaRotacao([])).toBeNull();
  });
  it("reveza de verdade ao longo dos envios", () => {
    const m = [
      { id: "a", criadoEm: "1", enviados: 0 },
      { id: "b", criadoEm: "2", enviados: 0 },
      { id: "c", criadoEm: "3", enviados: 0 },
    ];
    const ordem: string[] = [];
    for (let i = 0; i < 6; i++) {
      const id = proximoDaRotacao(m)!;
      ordem.push(id);
      m.find((x) => x.id === id)!.enviados++;
    }
    expect(ordem).toEqual(["a", "b", "c", "a", "b", "c"]);
  });
});

describe("estatisticasDosModelos", () => {
  it("conta envios, respondidos, taxa, leads e saídas por modelo", () => {
    const r = estatisticasDosModelos(
      ["m1", "m2"],
      [
        { id: "e1", modeloId: "m1", leadId: "l1" },
        { id: "e2", modeloId: "m1", leadId: "l2" },
        { id: "e3", modeloId: "m1", leadId: "l3" },
        { id: "e4", modeloId: "m1", leadId: "l4" },
        { id: "e5", modeloId: "m2", leadId: "l5" },
        { id: "e6", modeloId: null, leadId: "l6" },
      ],
      [
        { respondeA: "e1", pediuSaida: false },
        { respondeA: "e1", pediuSaida: false },
        { respondeA: "e2", pediuSaida: true },
        { respondeA: null, pediuSaida: false },
      ],
      new Set(["l1"]),
    );
    expect(r).toEqual([
      {
        modeloId: "m1",
        enviados: 4,
        respondidos: 2,
        taxaResposta: 50,
        viraramLead: 1,
        pediramSaida: 1,
      },
      {
        modeloId: "m2",
        enviados: 1,
        respondidos: 0,
        taxaResposta: 0,
        viraramLead: 0,
        pediramSaida: 0,
      },
    ]);
  });
  it("modelo sem envio não tem taxa", () => {
    expect(estatisticasDosModelos(["m"], [], [], new Set())[0]!.taxaResposta).toBeNull();
  });
});

describe("link do WhatsApp comercial", () => {
  it("monta o wa.me com o nome da rede na mensagem", () => {
    expect(linkWhatsappComercial("+55 17 99254-8558", "Clínica da Cidade")).toBe(
      "https://wa.me/5517992548558?text=" +
        encodeURIComponent(
          "Oi! Sou da Clínica da Cidade e gostaria de gerar mais leads qualificados para minha empresa.",
        ),
    );
  });
  it("sem número configurado não há link", () => {
    expect(linkWhatsappComercial("", "Rede")).toBe("");
    expect(linkWhatsappComercial(null, "Rede")).toBe("");
  });
  it("entra no texto do modelo pela variável", () => {
    const t = preencher("Fale comigo: {{link_whatsapp}}", {
      ...lead,
      whatsappComercial: "5517992548558",
    });
    expect(t).toContain("https://wa.me/5517992548558?text=Oi!%20Sou%20da%20Rede%20Exemplo");
  });
});

describe("dados que faltam", () => {
  it("aponta o que o modelo usa e o lead não tem", () => {
    const semDados = {
      ...lead,
      unidades: null,
      segmento: null,
      whatsappComercial: "5517992548558",
    };
    expect(
      dadosQueFaltam(["A {{rede}} tem {{unidades}} unidades", "{{segmento}}"], semDados),
    ).toEqual(["unidades", "segmento"]);
  });
  it("decisor vazio não impede (vira Olá!)", () => {
    expect(
      dadosQueFaltam(["Olá, {{primeiro_nome}}!"], {
        ...lead,
        decisor: null,
        whatsappComercial: "x",
      }),
    ).toEqual([]);
  });
  it("link sem número configurado conta como faltando", () => {
    expect(dadosQueFaltam(["{{link_whatsapp}}"], lead)).toEqual(["link_whatsapp"]);
  });
});

describe("segmento no meio da frase", () => {
  it("entra com a inicial minúscula, menos sigla", () => {
    expect(preencher("em {{segmento}}", { ...lead, segmento: "Sorveteria, açaí e massas" })).toBe(
      "em sorveteria, açaí e massas",
    );
    expect(preencher("em {{segmento}}", { ...lead, segmento: "TI e software" })).toBe(
      "em TI e software",
    );
  });
});
