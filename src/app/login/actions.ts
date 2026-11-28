"use server";

/**
 * Entrar com e-mail e senha, e o primeiro acesso do dono.
 *
 * Primeiro acesso: só funciona uma vez, com o e-mail definido em
 * GARDEN_EMAIL_DONO, e só enquanto não existe nenhuma conta. Assim o Nathan
 * escolhe a própria senha sem ninguém precisar enviar senha por chat.
 */
import { redirect } from "next/navigation";
import { envServidor } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** `email` e `nome` voltam para o formulário não apagar o que foi digitado. */
export type EstadoLogin = { erro: string | null; email?: string; nome?: string };

const SENHA_MINIMA = 10;

export async function entrar(_: EstadoLogin, form: FormData): Promise<EstadoLogin> {
  const email = String(form.get("email") ?? "")
    .trim()
    .toLowerCase();
  const senha = String(form.get("senha") ?? "");
  if (!email || !senha) return { erro: "Preencha e-mail e senha.", email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (error) return { erro: "E-mail ou senha incorretos.", email };
  redirect("/dashboard");
}

export async function primeiroAcesso(_: EstadoLogin, form: FormData): Promise<EstadoLogin> {
  const nome = String(form.get("nome") ?? "").trim();
  const email = String(form.get("email") ?? "")
    .trim()
    .toLowerCase();
  const senha = String(form.get("senha") ?? "");
  const confirmar = String(form.get("confirmar") ?? "");

  const volta = (erro: string): EstadoLogin => ({ erro, email, nome });
  if (!nome) return volta("Escreva seu nome.");
  if (senha.length < SENHA_MINIMA)
    return { erro: `A senha precisa de ${SENHA_MINIMA} caracteres ou mais.` };
  if (senha !== confirmar) return volta("As duas senhas não são iguais.");

  const { emailDono } = envServidor();
  // mesma mensagem nos dois casos, para não revelar qual e-mail é o do dono
  const recusa = volta("Primeiro acesso indisponível para este e-mail.");
  if (!emailDono || email !== emailDono) return recusa;

  const admin = createAdminClient();
  const { data: existentes, error: erroLista } = await admin.auth.admin.listUsers({ perPage: 1 });
  if (erroLista) return volta("Não foi possível verificar as contas. Tente de novo.");
  if (existentes.users.length > 0) return recusa;

  const { error } = await admin.auth.admin.createUser({
    email,
    password: senha,
    email_confirm: true,
    user_metadata: { nome },
  });
  if (error) return volta("Não foi possível criar a conta. Tente de novo.");

  const supabase = await createClient();
  await supabase.auth.signInWithPassword({ email, password: senha });
  redirect("/dashboard");
}
