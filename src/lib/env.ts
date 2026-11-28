/**
 * Variáveis de ambiente num ponto só. Lidas na hora do uso (e não ao
 * carregar o arquivo) para o build do GitHub Actions passar sem segredos.
 */

function obrigatoria(nome: string, valor: string | undefined): string {
  if (!valor) throw new Error(`Variável de ambiente ausente: ${nome}`);
  return valor;
}

/** Podem ir para o navegador. O Next troca o valor no build. */
export function envPublica() {
  return {
    supabaseUrl: obrigatoria("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
    supabaseAnonKey: obrigatoria(
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    ),
  };
}

/** Só servidor. Nunca importe em componente com "use client". */
export function envServidor() {
  return {
    serviceRoleKey: obrigatoria("SUPABASE_SERVICE_ROLE_KEY", process.env.SUPABASE_SERVICE_ROLE_KEY),
    /** e-mail de quem pode criar a primeira conta pela tela de login */
    emailDono: (process.env.GARDEN_EMAIL_DONO ?? "").trim().toLowerCase(),
  };
}
