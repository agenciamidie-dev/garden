/**
 * Tela Configurações. Por enquanto uma aba: E-mails (modelos em rotação e
 * os números de cada um).
 */
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { whatsappComercial } from "@/lib/email/config";
import { estatisticasModelos, listarModelos } from "@/lib/email/servico-modelos";
import { usuarioAtual } from "@/lib/supabase/server";
import { ModelosEmail, type ModeloNaTela } from "./modelos-email";

export const metadata: Metadata = { title: "Configurações" };
export const dynamic = "force-dynamic";

export default async function ConfiguracoesPage() {
  const u = await usuarioAtual();
  if (!u) redirect("/login");

  const [modelos, est] = await Promise.all([listarModelos(), estatisticasModelos()]);
  const numeros = new Map(
    ((est.corpo.modelos ?? []) as Record<string, unknown>[]).map((m) => [String(m.id), m]),
  );

  const naTela: ModeloNaTela[] = modelos.map((m) => {
    const n = numeros.get(m.id) ?? {};
    return {
      id: m.id,
      nome: m.nome,
      toque: m.toque,
      assunto: m.assunto,
      corpo: m.corpo,
      ativo: m.ativo,
      criadoPor: m.criado_por,
      enviados: Number(n.enviados ?? 0),
      respondidos: Number(n.respondidos ?? 0),
      taxa: n.taxa_resposta_pct == null ? null : Number(n.taxa_resposta_pct),
      viraramLead: Number(n.viraram_lead ?? 0),
      pediramSaida: Number(n.pediram_saida ?? 0),
    };
  });

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-8 sm:py-8">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Configurações</h1>
      </header>
      <nav className="border-line mb-6 flex gap-1 border-b">
        <span className="border-primary text-ink -mb-px border-b-2 px-3 py-2 text-sm font-semibold">
          E-mails
        </span>
      </nav>
      <ModelosEmail modelos={naTela} whatsapp={whatsappComercial()} />
    </div>
  );
}
