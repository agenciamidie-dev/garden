/**
 * Cliente Supabase para páginas e ações do servidor. A sessão vem dos
 * cookies e a RLS do banco aplica o acesso.
 */
import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { envPublica } from "@/lib/env";

export async function createClient() {
  const cookieStore = await cookies();
  const { supabaseUrl, supabaseAnonKey } = envPublica();
  return createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // chamado de página: cookies só leitura aqui; o middleware renova a sessão
        }
      },
    },
  });
}

/** Usuário logado e o nome que vai para o histórico, ou null. */
export async function usuarioAtual() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const nome =
    (user.user_metadata?.nome as string | undefined) ?? user.email?.split("@")[0] ?? "Usuário";
  return { id: user.id, email: user.email ?? "", nome, supabase };
}
