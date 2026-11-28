/**
 * Tela de login do Garden.
 */
import type { Metadata } from "next";
import { FormularioLogin } from "./formulario";

export const metadata: Metadata = { title: "Entrar | Garden" };

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className="bg-surface border-line w-full max-w-sm rounded-2xl border p-6 shadow-sm">
        <h1 className="text-2xl font-semibold tracking-tight">Garden</h1>
        <p className="text-muted mt-1 text-sm">CRM de prospecção da MIDIE</p>
        <FormularioLogin />
      </div>
    </main>
  );
}
