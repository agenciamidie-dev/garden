/**
 * Dashboard: busca os números no servidor e entrega prontos para a tela.
 */
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  dailyCounts,
  dayKey,
  greeting,
  monthFunnel,
  monthStartIso,
  percentChange,
} from "@/lib/domain/dashboard";
import { buscarTodas } from "@/lib/supabase/paginar";
import { usuarioAtual } from "@/lib/supabase/server";
import { DashboardAoVivo } from "./ao-vivo";
import { PainelDashboard, type DadosDashboard } from "./painel";

export const metadata: Metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

const TZ = "America/Sao_Paulo";
const DIA_MS = 86_400_000;

export default async function DashboardPage() {
  const u = await usuarioAtual();
  if (!u) redirect("/login");
  const sb = u.supabase;
  const agora = new Date();
  const desde60 = new Date(agora.getTime() - 60 * DIA_MS).toISOString();
  const inicioMes = monthStartIso(agora);

  // buscarTodas: o Supabase devolve no máximo mil linhas por consulta.
  const [etapas, recentes, movimentosMes] = await Promise.all([
    buscarTodas<{ etapa: string }>((de, ate) =>
      sb.from("leads").select("etapa").order("id").range(de, ate),
    ),
    // 60 dias: os 30 do gráfico e os 30 anteriores para comparar
    buscarTodas<{ criado_em: string }>((de, ate) =>
      sb
        .from("leads")
        .select("criado_em")
        .gte("criado_em", desde60)
        .order("criado_em")
        .range(de, ate),
    ),
    buscarTodas<{ lead_id: string; para: string }>((de, ate) =>
      sb
        .from("lead_etapas_historico")
        .select("lead_id, para")
        .gte("em", inicioMes)
        .order("id")
        .range(de, ate),
    ),
  ]);

  const hoje = dayKey(agora);
  const corte30 = agora.getTime() - 30 * DIA_MS;
  const ultimos30 = recentes.filter((r) => new Date(r.criado_em).getTime() >= corte30);
  const anteriores30 = recentes.length - ultimos30.length;
  const entraramMes = recentes.filter(
    (r) => r.criado_em >= new Date(inicioMes).toISOString(),
  ).length;

  const porEtapa: Record<string, number> = {};
  for (const l of etapas) porEtapa[l.etapa] = (porEtapa[l.etapa] ?? 0) + 1;

  const hojeTexto = new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(agora);
  const mes = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, month: "long" }).format(agora);

  const d: DadosDashboard = {
    saudacao: greeting(agora),
    primeiroNome: u.nome.split(" ")[0] ?? u.nome,
    hojeTexto: hojeTexto.charAt(0).toUpperCase() + hojeTexto.slice(1),
    leadsHoje: recentes.filter((r) => dayKey(new Date(r.criado_em)) === hoje).length,
    leadsMes: entraramMes,
    mes,
    funilMes: monthFunnel(entraramMes, movimentosMes),
    ultimos30: dailyCounts(
      ultimos30.map((r) => r.criado_em),
      30,
      agora,
    ),
    total30: ultimos30.length,
    variacao30: percentChange(ultimos30.length, anteriores30),
    porEtapa,
  };

  return (
    <>
      <DashboardAoVivo />
      <PainelDashboard d={d} />
    </>
  );
}
