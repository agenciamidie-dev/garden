/**
 * Cliente com a chave de serviço: passa por cima da RLS. Só para o servidor
 * (criar a primeira conta, API dos agentes). Nunca use em código do navegador.
 */
import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { envPublica, envServidor } from "@/lib/env";

export function createAdminClient() {
  return createSupabaseClient(envPublica().supabaseUrl, envServidor().serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
