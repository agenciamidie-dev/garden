"use client";

/**
 * Moldura de todas as telas logadas: menu lateral à esquerda e conteúdo à
 * direita. No celular, cabeçalho com o botão que abre o menu.
 */
import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { Logo } from "./logo";
import { MenuLateral } from "./menu-lateral";

export function Moldura({ usuario, children }: { usuario: string; children: ReactNode }) {
  const pathname = usePathname();
  const [aberto, setAberto] = useState(false);

  // fecha a gaveta ao trocar de página
  useEffect(() => setAberto(false), [pathname]);

  return (
    <div className="bg-ground flex h-dvh overflow-hidden">
      <MenuLateral usuario={usuario} aberto={aberto} aoFechar={() => setAberto(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-line bg-surface flex h-14 shrink-0 items-center gap-3 border-b px-4 md:hidden">
          <button
            type="button"
            onClick={() => setAberto(true)}
            aria-label="Abrir menu"
            className="text-muted hover:bg-surface-2 grid size-9 place-items-center rounded-lg"
          >
            <Menu className="size-5" />
          </button>
          <Logo className="text-ink" />
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
