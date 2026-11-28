/**
 * Tela Comercial: o kanban dos leads (quem demonstrou interesse), de todos
 * os funis. Mesmo quadro do Outbound, com as etapas do Comercial.
 */
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { etapasDoQuadro } from "@/lib/domain/etapas";
import { linhaParaLead } from "@/lib/leads/mapa";
import { buscarTodas } from "@/lib/supabase/paginar";
import { usuarioAtual } from "@/lib/supabase/server";
import { Quadro } from "../outbound/quadro";

export const metadata: Metadata = { title: "Comercial" };
export const dynamic = "force-dynamic";

export default async function ComercialPage() {
  const u = await usuarioAtual();
  if (!u) redirect("/login");
  const etapas = etapasDoQuadro("comercial").map((e) => e.chave);

  const [linhas, funis] = await Promise.all([
    buscarTodas<Record<string, unknown>>((de, ate) =>
      u.supabase
        .from("leads")
        .select("*")
        .in("etapa", etapas)
        .order("etapa_desde")
        .order("id")
        .range(de, ate),
    ),
    u.supabase.from("funis").select("chave, nome").order("criado_em"),
  ]);

  return (
    <Quadro
      quadro="comercial"
      leadsIniciais={linhas.map(linhaParaLead)}
      funis={(funis.data ?? []) as { chave: string; nome: string }[]}
      usuario={u.nome}
    />
  );
}
