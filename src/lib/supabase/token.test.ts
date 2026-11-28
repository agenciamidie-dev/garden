/**
 * Testes da leitura do token de sessão direto do cookie.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  envPublica: () => ({
    supabaseUrl: "https://abcdef.supabase.co",
    supabaseAnonKey: "anon",
  }),
}));

import { lerSessaoDoCookie } from "./token";

const b64url = (s: string) =>
  Buffer.from(s, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

function comCookie(cookie: string) {
  vi.stubGlobal("document", { cookie });
}

afterEach(() => vi.unstubAllGlobals());

describe("lerSessaoDoCookie", () => {
  const sessao = JSON.stringify({
    access_token: "tok.en.x",
    expires_at: 2_000_000_000,
    user: { name: "Lúcia" },
  });

  it("cookie inteiro com base64-", () => {
    comCookie(`outro=1; sb-abcdef-auth-token=base64-${b64url(sessao)}`);
    expect(lerSessaoDoCookie()).toEqual({ token: "tok.en.x", expiraEm: 2_000_000_000_000 });
  });

  it("cookie em pedaços .0 .1", () => {
    const v = `base64-${b64url(sessao)}`;
    const meio = Math.floor(v.length / 2);
    comCookie(
      `sb-abcdef-auth-token.0=${v.slice(0, meio)}; sb-abcdef-auth-token.1=${v.slice(meio)}`,
    );
    expect(lerSessaoDoCookie()?.token).toBe("tok.en.x");
  });

  it("sem cookie ou corrompido", () => {
    comCookie("a=1");
    expect(lerSessaoDoCookie()).toBeNull();
    comCookie("sb-abcdef-auth-token=base64-@@@");
    expect(lerSessaoDoCookie()).toBeNull();
  });
});
