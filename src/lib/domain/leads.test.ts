/**
 * Testes da aplicação de mudança de etapa e dos utilitários do lead.
 */
import { describe, expect, it } from "vitest";
import { aplicarMudanca, linkWhatsApp, resumoLocal, tempoDesde, type Lead } from "./leads";

const base: Lead = {
  id: "1",
  rede: "Rede Teste",
  segmento: "Alimentação",
  cidade: "São Paulo",
  uf: "SP",
  unidades: 40,
  investimentoFranqueado: null,
  anunciaFranquia: true,
  linkAnuncio: null,
  site: "https://redeteste.com.br",
  paginaFranquia: null,
  whatsapp: "11999990000",
  emailExpansao: "expansao@redeteste.com.br",
  decisor: "Ana",
  cargo: "Diretora de expansão",
  nota: 80,
  motivoNota: null,
  fonte: "Frank",
  funil: "prospeccao",
  etapa: "whatsapp_2",
  etapaDesde: "2026-11-01T12:00:00.000Z",
  criadoPor: "Frank",
  criadoEm: "2026-11-01T12:00:00.000Z",
  proximoPasso: null,
  proximoPassoEm: null,
  naoContatar: false,
  naoContatarEm: null,
  motivoDescarte: null,
  voltarEm: null,
};

const agora = new Date("2026-11-28T15:00:00.000Z");

describe("aplicarMudanca", () => {
  it("move e devolve o histórico com quem moveu", () => {
    const r = aplicarMudanca(base, { para: "reuniao_marcada" }, "Nathan", agora);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.lead.etapa).toBe("reuniao_marcada");
    expect(r.lead.etapaDesde).toBe(agora.toISOString());
    expect(r.historico).toEqual({
      leadId: "1",
      de: "whatsapp_2",
      para: "reuniao_marcada",
      por: "Nathan",
      em: agora.toISOString(),
      motivo: null,
    });
  });

  it("descarte sem resposta volta em 90 dias", () => {
    const r = aplicarMudanca(
      base,
      { para: "descartado", motivoDescarte: "Sem resposta na cadência" },
      null,
      agora,
    );
    if (!r.ok) throw new Error(r.erro);
    expect(r.lead.voltarEm).toBe("2027-02-26T15:00:00.000Z");
    expect(r.lead.naoContatar).toBe(false);
    expect(r.historico.por).toBeNull();
  });

  it("pedido para sair marca não contatar e nunca volta", () => {
    const r = aplicarMudanca(
      base,
      { para: "descartado", motivoDescarte: "Pediu para não ser contatado" },
      "Nathan",
      agora,
    );
    if (!r.ok) throw new Error(r.erro);
    expect(r.lead.naoContatar).toBe(true);
    expect(r.lead.voltarEm).toBeNull();
    const volta = aplicarMudanca(r.lead, { para: "lista" }, "Nathan", agora);
    expect(volta.ok).toBe(false);
  });

  it("limpa o motivo ao sair do descarte", () => {
    const descartado = { ...base, etapa: "descartado" as const, motivoDescarte: "Fora do perfil" };
    const r = aplicarMudanca(descartado, { para: "lista" }, "Nathan", agora);
    if (!r.ok) throw new Error(r.erro);
    expect(r.lead.motivoDescarte).toBeNull();
  });

  it("recusa mudança inválida sem alterar nada", () => {
    const r = aplicarMudanca(base, { para: "descartado" }, "Nathan", agora);
    expect(r.ok).toBe(false);
  });
});

describe("linkWhatsApp", () => {
  it("põe o 55 quando falta", () => {
    expect(linkWhatsApp("(11) 99999-0000")).toBe("https://wa.me/5511999990000");
  });
  it("mantém número já com 55", () => {
    expect(linkWhatsApp("+55 11 99999-0000")).toBe("https://wa.me/5511999990000");
  });
  it("recusa número curto", () => {
    expect(linkWhatsApp("9999")).toBeNull();
    expect(linkWhatsApp(null)).toBeNull();
  });
});

describe("tempoDesde", () => {
  it("escreve em português", () => {
    expect(tempoDesde("2026-11-28T14:59:30.000Z", agora)).toBe("agora");
    expect(tempoDesde("2026-11-28T14:30:00.000Z", agora)).toBe("há 30 min");
    expect(tempoDesde("2026-11-28T10:00:00.000Z", agora)).toBe("há 5 h");
    expect(tempoDesde("2026-11-27T10:00:00.000Z", agora)).toBe("há 1 dia");
    expect(tempoDesde("2026-11-20T10:00:00.000Z", agora)).toBe("há 8 dias");
  });
});

describe("resumoLocal", () => {
  it("pula o que estiver vazio", () => {
    expect(resumoLocal({ segmento: "Saúde", cidade: "", uf: "SP" })).toBe("Saúde · SP");
    expect(resumoLocal({ segmento: "", cidade: "Recife", uf: "PE" })).toBe("Recife/PE");
    expect(resumoLocal({ segmento: "", cidade: "", uf: "" })).toBe("");
  });
});
