/**
 * Tela inicial: o menu de módulos do Garden. Cada cartão abre um módulo
 * (lista em `src/lib/modulos.ts`). Fica fora do layout do CRM de propósito:
 * aqui ainda não se escolheu nenhum módulo, então não tem menu lateral.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, LogOut, Plus } from "lucide-react";
import { BotaoTema } from "@/components/botao-tema";
import { Logo } from "@/components/logo";
import { greeting } from "@/lib/domain/dashboard";
import { MODULOS } from "@/lib/modulos";
import { usuarioAtual } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Módulos" };
export const dynamic = "force-dynamic";

export default async function Inicio() {
  const u = await usuarioAtual();
  if (!u) redirect("/login");

  return (
    <div className="bg-ground min-h-dvh">
      <header className="bg-nav">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4">
          <Logo className="text-nav-ink" />
          <div className="flex items-center gap-1">
            <div className="w-36">
              <BotaoTema />
            </div>
            <form action="/sair" method="post">
              <button className="text-nav-muted hover:bg-nav-hover hover:text-nav-ink flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm transition-colors">
                <LogOut className="size-4" />
                <span className="hidden sm:inline">Sair</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10">
        <h1 className="text-ink text-2xl font-semibold">
          {greeting()}, {u.nome}
        </h1>
        <p className="text-muted mt-1 text-sm">Escolha o módulo que você quer abrir.</p>

        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MODULOS.map((m) => {
            const Icone = m.icone;
            return (
              <li key={m.id}>
                <Link
                  href={m.href}
                  className="group bg-surface border-line hover:border-primary focus-visible:ring-primary flex h-full flex-col gap-4 rounded-2xl border p-5 shadow-sm transition-colors focus-visible:ring-2 focus-visible:outline-none"
                >
                  <span className="bg-primary-soft text-primary grid size-11 place-items-center rounded-xl">
                    <Icone className="size-5" />
                  </span>
                  <span className="flex-1">
                    <span className="text-ink block text-lg font-semibold">{m.nome}</span>
                    <span className="text-muted mt-1 block text-sm">{m.descricao}</span>
                  </span>
                  <span className="text-primary flex items-center gap-1 text-sm font-medium">
                    Abrir
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </li>
            );
          })}
          <li className="border-line text-faint flex min-h-44 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed p-5 text-center text-sm">
            <Plus className="size-5" />
            Os próximos módulos aparecem aqui.
          </li>
        </ul>
      </main>
    </div>
  );
}
