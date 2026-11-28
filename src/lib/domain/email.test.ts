/**
 * Testes das regras do e-mail de prospecção: quem pode receber, limite
 * diário, rodapé, pedido para sair e ligação da resposta ao lead.
 */
import { describe, expect, it } from "vitest";
import {
  corpoComRodape,
  ehAutomatica,
  destinoDoLead,
  idsDoCabecalho,
  inicioDoDiaBrasilia,
  limiteDaRampa,
  ligarRespostaAoLead,
  pediuParaSair,
  restantesHoje,
  RODAPE_SAIR,
  textoSemCitacao,
  validarMensagem,
} from "./email";

const ok = { email_expansao: "expansao@rede.com.br", nao_contatar: false, etapa: "lista" };

describe("destinoDoLead", () => {
  it("usa o e-mail de expansão", () => {
    expect(destinoDoLead(ok)).toEqual({ ok: true, para: "expansao@rede.com.br" });
  });
  it("recusa lead sem e-mail", () => {
    expect(destinoDoLead({ ...ok, email_expansao: null }).ok).toBe(false);
    expect(destinoDoLead({ ...ok, email_expansao: "  " }).ok).toBe(false);
  });
  it("recusa e-mail inválido", () => {
    expect(destinoDoLead({ ...ok, email_expansao: "expansao arroba rede" }).ok).toBe(false);
  });
  it("recusa lead não contatar", () => {
    const r = destinoDoLead({ ...ok, nao_contatar: true });
    expect(r).toEqual({ ok: false, erro: "O lead está marcado como não contatar." });
  });
  it("recusa lead descartado", () => {
    expect(destinoDoLead({ ...ok, etapa: "descartado" }).ok).toBe(false);
  });
});

describe("limite diário", () => {
  it("conta o dia de Brasília, não o do servidor", () => {
    // 02:00 UTC do dia 29 ainda é 23:00 do dia 28 em Brasília
    expect(inicioDoDiaBrasilia(new Date("2026-11-29T02:00:00Z"))).toBe("2026-11-28T00:00:00-03:00");
    // 03:00 UTC do dia 29 já é meia-noite do dia 29: o limite vira
    expect(inicioDoDiaBrasilia(new Date("2026-11-29T03:00:00Z"))).toBe("2026-11-29T00:00:00-03:00");
  });
  it("restantes nunca fica negativo", () => {
    expect(restantesHoje(0, 10)).toBe(10);
    expect(restantesHoje(9, 10)).toBe(1);
    expect(restantesHoje(10, 10)).toBe(0);
    expect(restantesHoje(12, 10)).toBe(0);
  });
});

describe("mensagem", () => {
  it("exige assunto e corpo", () => {
    expect(validarMensagem("", "oi")).toHaveLength(1);
    expect(validarMensagem("Oi", "")).toHaveLength(1);
    expect(validarMensagem("Oi", "Tudo bem?")).toEqual([]);
  });
  it("recusa quebra de linha no assunto (evita injetar cabeçalho)", () => {
    expect(validarMensagem("Oi\nBcc: x@y.com", "texto")).toHaveLength(1);
  });
  it("põe o rodapé uma vez só", () => {
    const c = corpoComRodape("Olá, tudo bem?\r\n");
    expect(c).toBe(`Olá, tudo bem?\n\n${RODAPE_SAIR}`);
    expect(corpoComRodape(c)).toBe(c);
  });
});

describe("pedido para sair", () => {
  it("reconhece os pedidos", () => {
    expect(pediuParaSair("Re: Proposta", "SAIR")).toBe(true);
    expect(pediuParaSair("sair", "")).toBe(true);
    expect(pediuParaSair("Re: Oi", "Obrigado, mas não tenho interesse.")).toBe(true);
    expect(pediuParaSair("Re: Oi", "Por favor, remova meu e-mail da lista.")).toBe(true);
    expect(pediuParaSair("Re: Oi", "Não me escreva mais.")).toBe(true);
    expect(pediuParaSair("Re: Oi", "Não temos interesse no momento")).toBe(true);
  });
  it("não confunde conversa normal", () => {
    expect(pediuParaSair("Re: Oi", "Vou sair de férias, falamos em janeiro.")).toBe(false);
    expect(pediuParaSair("Re: Oi", "Tenho interesse sim, podemos conversar?")).toBe(false);
  });
  it("ignora o rodapé do nosso e-mail citado na resposta", () => {
    const resposta = [
      "Pode me ligar amanhã?",
      "",
      "Em sex., 28 de nov. de 2026 às 10:00, Nathan <contato@agenciamidie.com> escreveu:",
      "> Olá!",
      `> ${RODAPE_SAIR}`,
    ].join("\n");
    expect(textoSemCitacao(resposta)).toBe("Pode me ligar amanhã?");
    expect(pediuParaSair("Re: Oi", resposta)).toBe(false);
  });
});

describe("ligar resposta ao lead", () => {
  const porId = new Map([
    ["abc@agenciamidie.com", "lead-1"],
    ["xyz@agenciamidie.com", "lead-2"],
  ]);
  const porEmail = new Map([
    ["expansao@rede.com.br", ["lead-3"]],
    ["contato@grupo.com.br", ["lead-4", "lead-5"]],
  ]);

  it("pelo In-Reply-To", () => {
    expect(
      ligarRespostaAoLead(
        { inReplyTo: "<abc@agenciamidie.com>", referencias: null, de: "outra@x.com" },
        porId,
        porEmail,
      ),
    ).toEqual({ leadId: "lead-1", por: "message_id" });
  });

  it("pelo References quando o In-Reply-To não é nosso", () => {
    expect(
      ligarRespostaAoLead(
        {
          inReplyTo: "<desconhecido@gmail.com>",
          referencias: "<xyz@agenciamidie.com> <desconhecido@gmail.com>",
          de: "outra@x.com",
        },
        porId,
        porEmail,
      ),
    ).toEqual({ leadId: "lead-2", por: "message_id" });
  });

  it("pelo remetente, sem diferença de maiúscula", () => {
    expect(
      ligarRespostaAoLead(
        { inReplyTo: null, referencias: null, de: "Expansao@Rede.com.br" },
        porId,
        porEmail,
      ),
    ).toEqual({ leadId: "lead-3", por: "remetente" });
  });

  it("remetente de dois leads ou desconhecido fica sem lead", () => {
    expect(
      ligarRespostaAoLead(
        { inReplyTo: null, referencias: null, de: "contato@grupo.com.br" },
        porId,
        porEmail,
      ),
    ).toBeNull();
    expect(
      ligarRespostaAoLead(
        { inReplyTo: null, referencias: null, de: "ninguem@x.com" },
        porId,
        porEmail,
      ),
    ).toBeNull();
  });

  it("lê vários ids do cabeçalho", () => {
    expect(idsDoCabecalho("<a@b> <c@d>")).toEqual(["a@b", "c@d"]);
    expect(idsDoCabecalho(["<a@b>", "<c@d>"])).toEqual(["a@b", "c@d"]);
    expect(idsDoCabecalho(null)).toEqual([]);
  });
});

describe("resposta automática", () => {
  it("reconhece pelos cabeçalhos e pelo assunto", () => {
    expect(ehAutomatica({ autoSubmitted: "auto-replied" })).toBe(true);
    expect(ehAutomatica({ precedence: "bulk" })).toBe(true);
    expect(ehAutomatica({ assunto: "Resposta automática: Expansão" })).toBe(true);
    expect(ehAutomatica({ assunto: "Out of Office: Expansão" })).toBe(true);
  });
  it("resposta de gente não é automática", () => {
    expect(ehAutomatica({ autoSubmitted: "no", assunto: "Re: Expansão" })).toBe(false);
    expect(ehAutomatica({})).toBe(false);
  });
});

describe("limite que sobe sozinho", () => {
  const rampa = [15, 25, 35, 50];
  const dia = (d: string) => new Date(`${d}T15:00:00Z`);
  it("sobe um degrau por semana a partir do início", () => {
    expect(limiteDaRampa(rampa, "2026-11-28", 10, dia("2026-11-28"))).toBe(15);
    expect(limiteDaRampa(rampa, "2026-11-28", 10, dia("2026-12-04"))).toBe(15);
    expect(limiteDaRampa(rampa, "2026-11-28", 10, dia("2026-12-05"))).toBe(25);
    expect(limiteDaRampa(rampa, "2026-11-28", 10, dia("2026-12-12"))).toBe(35);
    expect(limiteDaRampa(rampa, "2026-11-28", 10, dia("2026-12-19"))).toBe(50);
    expect(limiteDaRampa(rampa, "2026-11-28", 10, dia("2027-03-01"))).toBe(50);
  });
  it("vira o dia no horário de Brasília", () => {
    // 02:00 UTC do dia 5 ainda é dia 4 em Brasília: semana 1
    expect(limiteDaRampa(rampa, "2026-11-28", 10, new Date("2026-12-05T02:00:00Z"))).toBe(15);
  });
  it("sem rampa vale o fixo, e nunca passa do teto do Titan", () => {
    expect(limiteDaRampa([], null, 10)).toBe(10);
    expect(limiteDaRampa([200], "2026-11-28", 10, dia("2026-11-28"))).toBe(100);
  });
});
