"use client";

/**
 * Botão de modo claro/escuro do menu. A escolha fica no navegador; o tema é
 * aplicado antes de a página aparecer (script no layout raiz).
 */
import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

export function BotaoTema({ recolhido }: { recolhido?: boolean }) {
  const [escuro, setEscuro] = useState(false);

  useEffect(() => setEscuro(document.documentElement.classList.contains("dark")), []);

  function trocar() {
    const novo = !escuro;
    setEscuro(novo);
    document.documentElement.classList.toggle("dark", novo);
    try {
      window.localStorage.setItem("garden:tema", novo ? "escuro" : "claro");
    } catch {
      // sem armazenamento: vale até recarregar
    }
  }

  return (
    <button
      type="button"
      onClick={trocar}
      title={escuro ? "Modo claro" : "Modo escuro"}
      className={cn(
        "text-nav-muted hover:bg-nav-hover hover:text-nav-ink flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
        recolhido && "md:justify-center md:px-0",
      )}
    >
      {escuro ? <Sun className="size-4 shrink-0" /> : <Moon className="size-4 shrink-0" />}
      <span className={cn(recolhido && "md:hidden")}>{escuro ? "Modo claro" : "Modo escuro"}</span>
    </button>
  );
}
