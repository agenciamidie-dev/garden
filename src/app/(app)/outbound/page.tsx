/**
 * Tela Outbound: o pipeline (kanban) da prospecção ativa. Busca os leads e os funis no
 * servidor e entrega para o quadro.
 */
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { etapasDoQuadro } from "@/lib/domain/etapas";
import { linhaParaLead } from "@/lib/leads/mapa";
import { buscarTodas } from "@/lib/supabase/paginar";
import { usuarioAtual } from "@/lib/supabase/server";
import { Quadro } from "./quadro";

export const metadata: Metadata = { title: "Outbound" };
export const dynamic = "force-dynamic";

export default async function PipelinePage() {
  const u = await usuarioAtual();
  if (!u) redirect("/login");

  const [linhas, funis] = await Promise.all([
    buscarTodas<Record<string, unknown>>((de, ate) =>
      u.supabase
        .from("leads")
        .select("*")
        .in(
          "etapa",
          etapasDoQuadro("outbound").map((e) => e.chave),
        )
        .order("etapa_desde")
        .order("id")
        .range(de, ate),
    ),
    u.supabase.from("funis").select("chave, nome").order("criado_em"),
  ]);

  return (
    <Quadro
      quadro="outbound"
      leadsIniciais={linhas.map(linhaParaLead)}
      funis={(funis.data ?? []) as { chave: string; nome: string }[]}
      usuario={u.nome}
    />
  );
}
