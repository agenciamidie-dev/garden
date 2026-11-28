"use server";

/**
 * Ações da tela Configurações: criar, editar, ativar e desativar modelos de
 * e-mail. Toda ação confere o login; quem cria fica registrado.
 */
import { revalidatePath } from "next/cache";
import { atualizarModelo, criarModelo } from "@/lib/email/servico-modelos";
import { usuarioAtual } from "@/lib/supabase/server";

export type ResultadoModelo = { ok: boolean; mensagem: string; erros?: string[] };

export type DadosModelo = {
  nome: string;
  toque: string;
  assunto: string;
  corpo: string;
  ativo?: boolean;
};

export async function salvarModelo(
  id: string | null,
  dados: DadosModelo,
): Promise<ResultadoModelo> {
  const u = await usuarioAtual();
  if (!u) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };
  const r = id ? await atualizarModelo(id, dados) : await criarModelo(dados, u.nome);
  revalidatePath("/configuracoes");
  if (r.status >= 400) {
    return {
      ok: false,
      mensagem: String(r.corpo.erro),
      erros: (r.corpo.erros as string[] | undefined) ?? undefined,
    };
  }
  return { ok: true, mensagem: id ? "Modelo salvo." : "Modelo criado." };
}

export async function alternarAtivo(id: string, ativo: boolean): Promise<ResultadoModelo> {
  const u = await usuarioAtual();
  if (!u) return { ok: false, mensagem: "Sua sessão expirou. Entre de novo." };
  const r = await atualizarModelo(id, { ativo });
  revalidatePath("/configuracoes");
  if (r.status >= 400) return { ok: false, mensagem: String(r.corpo.erro) };
  return { ok: true, mensagem: ativo ? "Modelo ativado." : "Modelo desativado." };
}
