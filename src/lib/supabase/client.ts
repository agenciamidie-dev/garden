"use client";

/**
 * Cliente Supabase do navegador, usado só pelo tempo real
 * (`use-realtime.ts`). As buscas usam o token do cookie (`token.ts`).
 */
import { createBrowserClient } from "@supabase/ssr";
import { envPublica } from "@/lib/env";

export function createClient() {
  const { supabaseUrl, supabaseAnonKey } = envPublica();
  return createBrowserClient(supabaseUrl, supabaseAnonKey, {
    // O Chrome freia os timers de aba escondida. Sem o worker, o "batimento"
    // do tempo real atrasa, o servidor derruba a conexão e os eventos param.
    realtime: { worker: true },
  });
}
