/**
 * Tela E-mails: rascunhos para aprovar e respostas recebidas.
 */
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { limiteDiario } from "@/lib/email/config";
import { restantes } from "@/lib/email/servico-email";
import { usuarioAtual } from "@/lib/supabase/server";
import { TelaEmails, type EmailNaTela } from "./tela-emails";

export const metadata: Metadata = { title: "E-mails" };
export const dynamic = "force-dynamic";

export default async function EmailsPage({
  searchParams,
}: {
  searchParams: Promise<{ aba?: string }>;
}) {
  const u = await usuarioAtual();
  if (!u) redirect("/login");
  const { aba } = await searchParams;

  const campos =
    "id, lead_id, direcao, status, assunto, corpo, de, para, criado_por, erro, criado_em, recebido_em, pediu_saida, leads(rede, etapa)";
  const sb = u.supabase;
  const [rascunhos, respostas, vagas] = await Promise.all([
    sb.from("emails").select(campos).eq("status", "rascunho").order("criado_em").limit(200),
    sb
      .from("emails")
      .select(campos)
      .eq("direcao", "recebido")
      .order("criado_em", { ascending: false })
      .limit(100),
    restantes(),
  ]);

  const mapear = (linhas: Record<string, unknown>[] | null): EmailNaTela[] =>
    (linhas ?? []).map((e) => ({
      id: String(e.id),
      leadId: e.lead_id ? String(e.lead_id) : null,
      rede: (e.leads as { rede?: string } | null)?.rede ?? null,
      etapaLead: (e.leads as { etapa?: string } | null)?.etapa ?? null,
      assunto: String(e.assunto ?? ""),
      corpo: String(e.corpo ?? ""),
      de: e.de ? String(e.de) : null,
      para: e.para ? String(e.para) : null,
      criadoPor: e.criado_por ? String(e.criado_por) : null,
      erro: e.erro ? String(e.erro) : null,
      quando: String(e.recebido_em ?? e.criado_em),
      pediuSaida: Boolean(e.pediu_saida),
    }));

  return (
    <TelaEmails
      aba={aba === "respostas" ? "respostas" : "aprovar"}
      rascunhos={mapear(rascunhos.data as Record<string, unknown>[] | null)}
      respostas={mapear(respostas.data as Record<string, unknown>[] | null)}
      restantes={vagas}
      limite={limiteDiario()}
    />
  );
}
