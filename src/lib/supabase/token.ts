"use client";

import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import { envPublica } from "@/lib/env";

/**
 * Sessão lida direto do cookie, sem passar pelo login do supabase-js no
 * navegador.
 *
 * Por quê: o supabase-js protege a sessão com uma trava do navegador. Depois
 * de a aba ficar um tempo escondida, essa trava às vezes não solta mais, e
 * toda busca que espera por ela fica parada para sempre — o tempo real
 * assinava sem token (o RLS então não entregava nada) e a tela só voltava
 * recarregando. O cookie é o mesmo que o servidor usa; aqui só o lemos.
 * Quando o token está para vencer, o servidor renova (`/api/sessao`).
 */

const MARGEM_MS = 60_000;

function nomeDoCookie(): string {
  const ref = new URL(envPublica().supabaseUrl).hostname.split(".")[0];
  return `sb-${ref}-auth-token`;
}

function lerCookies(): Map<string, string> {
  const m = new Map<string, string>();
  for (const parte of document.cookie.split(";")) {
    const i = parte.indexOf("=");
    if (i < 0) continue;
    const k = parte.slice(0, i).trim();
    try {
      m.set(k, decodeURIComponent(parte.slice(i + 1).trim()));
    } catch {
      m.set(k, parte.slice(i + 1).trim());
    }
  }
  return m;
}

function base64UrlParaTexto(b64: string): string {
  const normal = b64.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(normal + "=".repeat((4 - (normal.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

type Sessao = { token: string; expiraEm: number };

/** Lê o token do cookie (inteiro ou em pedaços .0, .1…). */
export function lerSessaoDoCookie(): Sessao | null {
  if (typeof document === "undefined") return null;
  const nome = nomeDoCookie();
  const cookies = lerCookies();
  let valor = cookies.get(nome) ?? null;
  if (!valor) {
    const partes: string[] = [];
    for (let i = 0; cookies.has(`${nome}.${i}`); i++) partes.push(cookies.get(`${nome}.${i}`)!);
    valor = partes.length ? partes.join("") : null;
  }
  if (!valor) return null;
  try {
    const json = valor.startsWith("base64-") ? base64UrlParaTexto(valor.slice(7)) : valor;
    const s = JSON.parse(json) as { access_token?: string; expires_at?: number };
    if (!s.access_token) return null;
    return { token: s.access_token, expiraEm: (s.expires_at ?? 0) * 1000 };
  } catch {
    return null;
  }
}

let renovando: Promise<void> | null = null;

/** Pede ao servidor para renovar a sessão (ele regrava o cookie). */
async function renovarNoServidor(): Promise<void> {
  if (!renovando) {
    renovando = (async () => {
      const ctrl = new AbortController();
      const limite = setTimeout(() => ctrl.abort(), 8_000);
      try {
        await fetch("/api/sessao", { cache: "no-store", signal: ctrl.signal });
      } catch {
        // sem internet: tenta de novo na próxima
      } finally {
        clearTimeout(limite);
        renovando = null;
      }
    })();
  }
  return renovando;
}

/** Token válido, renovando pelo servidor quando falta pouco para vencer. */
export async function obterToken(): Promise<string | null> {
  let s = lerSessaoDoCookie();
  if (!s || s.expiraEm - Date.now() < MARGEM_MS) {
    await renovarNoServidor();
    s = lerSessaoDoCookie();
  }
  return s && s.expiraEm > Date.now() ? s.token : null;
}

/**
 * Cliente só para buscas, com o token do cookie e sem login próprio (sem
 * trava, sem guardar sessão). Um só, trocado quando o token muda.
 */
let cache: { token: string; cliente: SupabaseClient } | null = null;

export async function clienteDeBusca(): Promise<SupabaseClient | null> {
  const token = await obterToken();
  if (!token) return null;
  if (cache?.token !== token) {
    cache = {
      token,
      cliente: createSupabaseClient(envPublica().supabaseUrl, envPublica().supabaseAnonKey, {
        global: { headers: { Authorization: `Bearer ${token}` } },
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
          storageKey: "garden-busca",
        },
      }),
    };
  }
  return cache.cliente;
}

/** Id do usuário logado, tirado do token (sem chamar o login do supabase-js). */
export async function idDoUsuario(): Promise<string | null> {
  const token = await obterToken();
  if (!token) return null;
  try {
    const payload = JSON.parse(base64UrlParaTexto(token.split(".")[1] ?? "")) as { sub?: string };
    return payload.sub ?? null;
  } catch {
    return null;
  }
}
