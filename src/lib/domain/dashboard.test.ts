/**
 * Testes das contas do Dashboard.
 */
import { describe, expect, it } from "vitest";
import {
  dailyCounts,
  dayKey,
  greeting,
  monthFunnel,
  monthStartIso,
  percentChange,
  rate,
  viraramLead,
} from "./dashboard";

describe("saudação pela hora de Brasília", () => {
  it("usa o fuso de São Paulo, não o do servidor", () => {
    // 11:00 UTC = 08:00 em São Paulo
    expect(greeting(new Date("2026-11-11T11:00:00Z"))).toBe("Bom dia");
    // 16:00 UTC = 13:00
    expect(greeting(new Date("2026-11-11T16:00:00Z"))).toBe("Boa tarde");
    // 01:00 UTC = 22:00 do dia anterior
    expect(greeting(new Date("2026-11-12T01:00:00Z"))).toBe("Boa noite");
  });
});

describe("leads por dia", () => {
  const agora = new Date("2026-11-11T15:00:00Z");

  it("preenche com zero os dias sem lead e termina hoje", () => {
    const r = dailyCounts(["2026-11-11T12:00:00Z", "2026-11-11T13:00:00Z"], 3, agora);
    expect(r).toEqual([
      { day: "2026-11-09", count: 0 },
      { day: "2026-11-10", count: 0 },
      { day: "2026-11-11", count: 2 },
    ]);
  });

  it("lead às 22h de São Paulo conta no dia de São Paulo, não no do UTC", () => {
    // 01:30 UTC do dia 11 = 22:30 do dia 10 em São Paulo
    expect(dayKey(new Date("2026-11-11T01:30:00Z"))).toBe("2026-11-10");
    const r = dailyCounts(["2026-11-11T01:30:00Z"], 2, agora);
    expect(r[0]).toEqual({ day: "2026-11-10", count: 1 });
  });
});

describe("variação", () => {
  it("arredonda e não divide por zero", () => {
    expect(percentChange(15, 10)).toBe(50);
    expect(percentChange(5, 10)).toBe(-50);
    expect(percentChange(3, 0)).toBeNull();
  });
});

describe("resultado do mês", () => {
  it("começa o mês no fuso de Brasília", () => {
    // 1º de dezembro 01:00 UTC ainda é 30 de novembro em Brasília.
    expect(monthStartIso(new Date("2026-12-01T01:00:00Z"))).toBe("2026-11-01T00:00:00-03:00");
    expect(monthStartIso(new Date("2026-12-01T04:00:00Z"))).toBe("2026-12-01T00:00:00-03:00");
  });

  it("conta rede uma vez e trata atalho como etapa cumprida", () => {
    const f = monthFunnel(10, [
      { lead_id: "a", para: "email_1" },
      { lead_id: "a", para: "whatsapp_1" },
      { lead_id: "a", para: "novo_lead" },
      { lead_id: "a", para: "reuniao_marcada" },
      { lead_id: "b", para: "fechado" },
      { lead_id: "c", para: "email_1" },
      { lead_id: "c", para: "descartado" },
      { lead_id: "d", para: "lista" },
      { lead_id: "e", para: "novo_lead" },
      { lead_id: "e", para: "perdido" },
    ]);
    expect(f).toEqual({
      entraram: 10,
      abordados: 4,
      leads: 3,
      proposta: 1,
      fechados: 1,
      descartados: 1,
      perdidos: 1,
    });
  });

  it("porcentagem sem base é null", () => {
    expect(rate(1, 0)).toBeNull();
    expect(rate(1, 3)).toBe(33);
  });
});

describe("viraram lead", () => {
  it("conta a primeira vez que a rede mostrou interesse, uma vez só", () => {
    const datas = viraramLead([
      { lead_id: "a", para: "email_1", em: "2026-11-01T10:00:00Z" },
      { lead_id: "a", para: "novo_lead", em: "2026-11-05T10:00:00Z" },
      { lead_id: "a", para: "proposta_enviada", em: "2026-11-09T10:00:00Z" },
      { lead_id: "b", para: "fechado", em: "2026-11-07T10:00:00Z" },
      { lead_id: "b", para: "reuniao_marcada", em: "2026-11-06T10:00:00Z" },
      { lead_id: "c", para: "lista", em: "2026-11-02T10:00:00Z" },
      { lead_id: "d", para: "descartado", em: "2026-11-03T10:00:00Z" },
    ]);
    expect(datas.sort()).toEqual(["2026-11-05T10:00:00Z", "2026-11-06T10:00:00Z"]);
  });
});
