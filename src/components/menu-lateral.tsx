"use client";

/**
 * Menu lateral do módulo CRM (igual ao do MIDIE360): logo, "Módulos" para
 * voltar à tela inicial, itens do CRM e, embaixo, tema e sair.
 * No computador pode ser recolhido (fica salvo no navegador); no celular é
 * uma gaveta que abre pelo botão do cabeçalho.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  LogOut,
  Handshake,
  LayoutGrid,
  Mail,
  PanelLeftClose,
  PanelLeftOpen,
  Send,
  Settings,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { BotaoTema } from "./botao-tema";
import { Logo, Marca } from "./logo";

const ITENS: { href: string; nome: string; icone: LucideIcon }[] = [
  { href: "/dashboard", nome: "Dashboard", icone: LayoutDashboard },
  { href: "/outbound", nome: "Outbound", icone: Send },
  { href: "/comercial", nome: "Comercial", icone: Handshake },
  { href: "/emails", nome: "E-mails", icone: Mail },
  { href: "/configuracoes", nome: "Configurações", icone: Settings },
];

const CHAVE_RECOLHIDO = "garden:menu-recolhido";

export function MenuLateral({
  usuario,
  aberto,
  aoFechar,
}: {
  usuario: string;
  aberto: boolean;
  aoFechar: () => void;
}) {
  const pathname = usePathname();
  const [recolhido, setRecolhido] = useState(false);

  useEffect(() => {
    try {
      setRecolhido(window.localStorage.getItem(CHAVE_RECOLHIDO) === "1");
    } catch {
      // sem armazenamento: menu aberto
    }
  }, []);

  function alternar() {
    setRecolhido((r) => {
      try {
        window.localStorage.setItem(CHAVE_RECOLHIDO, r ? "0" : "1");
      } catch {
        // sem armazenamento: vale até recarregar
      }
      return !r;
    });
  }

  const classeLink = (ativo: boolean) =>
    cn(
      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
      recolhido && "md:justify-center md:px-0",
      ativo
        ? "bg-accent text-accent-ink font-semibold"
        : "text-nav-muted hover:bg-nav-hover hover:text-nav-ink",
    );
  const classeNome = cn(recolhido && "md:hidden");

  return (
    <>
      <div
        onClick={aoFechar}
        aria-hidden
        className={cn(
          "bg-nav/60 fixed inset-0 z-40 transition-opacity md:hidden",
          aberto ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      <aside
        className={cn(
          "bg-nav text-nav-muted fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col transition-transform duration-200",
          "md:static md:z-auto md:translate-x-0 md:transition-[width]",
          aberto ? "translate-x-0" : "-translate-x-full",
          recolhido ? "md:w-16" : "md:w-60",
        )}
      >
        <div
          className={cn(
            "flex items-center justify-between gap-2 px-3 pt-6 pb-5",
            recolhido && "md:justify-center",
          )}
        >
          <div className={cn("min-w-0 px-2", recolhido && "md:hidden")}>
            <Logo className="text-nav-ink" />
            <p className="text-nav-muted mt-1 truncate text-xs">{usuario}</p>
          </div>
          {recolhido ? <Marca className="hidden size-7 md:block" /> : null}

          <button
            type="button"
            onClick={alternar}
            aria-label={recolhido ? "Expandir menu" : "Recolher menu"}
            title={recolhido ? "Expandir menu" : "Recolher menu"}
            className={cn(
              "text-nav-muted hover:bg-nav-hover hover:text-nav-ink hidden size-8 shrink-0 place-items-center rounded-lg md:grid",
              recolhido && "md:hidden",
            )}
          >
            <PanelLeftClose className="size-4" />
          </button>
          <button
            type="button"
            onClick={aoFechar}
            aria-label="Fechar menu"
            className="text-nav-muted hover:bg-nav-hover hover:text-nav-ink grid size-8 shrink-0 place-items-center rounded-lg md:hidden"
          >
            <X className="size-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3">
          <Link
            href="/"
            onClick={aoFechar}
            title={recolhido ? "Todos os módulos" : undefined}
            className={classeLink(false)}
          >
            <LayoutGrid className="size-4 shrink-0" />
            <span className={classeNome}>Módulos</span>
          </Link>
          <p
            className={cn(
              "text-nav-muted px-3 pt-4 pb-1 text-[11px] font-semibold tracking-wider uppercase",
              recolhido && "md:hidden",
            )}
          >
            CRM
          </p>
          {ITENS.map((item) => {
            const ativo = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icone = item.icone;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={aoFechar}
                title={recolhido ? item.nome : undefined}
                className={classeLink(ativo)}
              >
                <Icone className="size-4 shrink-0" />
                <span className={classeNome}>{item.nome}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-nav-hover space-y-0.5 border-t p-3">
          {recolhido ? (
            <button
              type="button"
              onClick={alternar}
              aria-label="Expandir menu"
              title="Expandir menu"
              className={cn(classeLink(false), "hidden w-full md:flex")}
            >
              <PanelLeftOpen className="size-4 shrink-0" />
            </button>
          ) : null}
          <BotaoTema recolhido={recolhido} />
          <form action="/sair" method="post">
            <button
              className={cn(classeLink(false), "w-full")}
              title={recolhido ? "Sair" : undefined}
            >
              <LogOut className="size-4 shrink-0" />
              <span className={classeNome}>Sair</span>
            </button>
          </form>
        </div>
      </aside>
    </>
  );
}
