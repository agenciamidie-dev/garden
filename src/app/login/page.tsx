/**
 * Tela de login do Garden.
 */
import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { FormularioLogin } from "./formulario";

export const metadata: Metadata = { title: "Entrar | Garden" };

export default function LoginPage() {
  return (
    <main className="bg-marca-fundo flex min-h-dvh flex-col items-center justify-center gap-8 p-4">
      <Logo tamanho="lg" className="text-marca-texto" />
      <div className="bg-surface border-line w-full max-w-sm rounded-2xl border p-6 shadow-sm">
        <h1 className="text-lg font-semibold">Entrar</h1>
        <p className="text-muted mt-1 text-sm">CRM de prospecção da MIDIE</p>
        <FormularioLogin />
      </div>
    </main>
  );
}
