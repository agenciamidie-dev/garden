/**
 * Testes da trava que deixa só os agentes liberados usarem o Garden.
 */
import { describe, expect, it } from "vitest";
import { agenteLiberado } from "./agentes-liberados";

describe("agenteLiberado", () => {
  it("deixa o Frank passar, com qualquer caixa", () => {
    expect(agenteLiberado("Frank")).toBe(true);
    expect(agenteLiberado(" frank ")).toBe(true);
    expect(agenteLiberado("FRANK")).toBe(true);
  });
  it("barra os pausados e quem não diz o nome", () => {
    expect(agenteLiberado("Chico")).toBe(false);
    expect(agenteLiberado("Justin")).toBe(false);
    expect(agenteLiberado("Frank 2")).toBe(false);
    expect(agenteLiberado(null)).toBe(false);
  });
});
