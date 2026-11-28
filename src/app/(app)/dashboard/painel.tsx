/**
 * Desenho do Dashboard (mesmo estilo do Painel do MIDIE360). Só desenha:
 * os números chegam prontos do `page.tsx`.
 */
import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { ETAPAS, NOMES_BLOCO, type Bloco } from "@/lib/domain/etapas";
import { rate, type DailyCount, type MonthFunnel } from "@/lib/domain/dashboard";
import { GraficoLeads } from "@/components/grafico-leads";

export type DadosDashboard = {
  saudacao: string;
  primeiroNome: string;
  hojeTexto: string;
  /** redes que viraram lead hoje (demonstraram interesse) */
  leadsHoje: number;
  leadsMes: number;
  /** prospects que entraram na Lista hoje (Frank) */
  prospectsHoje: number;
  /** "novembro" */
  mes: string;
  funilMes: MonthFunnel;
  ultimos30: DailyCount[];
  total30: number;
  /** variação dos últimos 30 dias contra os 30 anteriores; null sem base */
  variacao30: number | null;
  porEtapa: Record<string, number>;
};

export function PainelDashboard({ d }: { d: DadosDashboard }) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-8 sm:py-8">
      <header className="mb-7">
        <p className="text-muted text-sm">{d.hojeTexto}</p>
        <h1 className="text-ink mt-1 text-3xl font-semibold tracking-tight sm:text-[40px] sm:leading-tight">
          {d.saudacao}, {d.primeiroNome}
        </h1>
        <p className="text-muted mt-1.5 text-sm">
          Como está a prospecção da MIDIE agora, e o que precisa de você.
        </p>
      </header>

      <section className="grid gap-4 lg:grid-cols-12">
        <div className="bg-brand text-brand-ink flex flex-col justify-between rounded-3xl p-6 lg:col-span-5">
          <div>
            <p className="text-base font-bold">Leads novos hoje</p>
            <p className="text-xs opacity-80">Redes que demonstraram interesse</p>
            <p className="mt-2 text-6xl font-semibold tracking-tight tabular-nums">{d.leadsHoje}</p>
            <p className="mt-2 text-[15px]/relaxed font-semibold">
              {d.leadsMes} neste mês · {d.total30} nos últimos 30 dias
            </p>
          </div>
          <p className="mt-4 text-sm opacity-90">
            Prospecção de hoje:{" "}
            <span className="font-semibold">
              {d.prospectsHoje} {d.prospectsHoje === 1 ? "rede nova" : "redes novas"} na Lista
            </span>
          </p>
          <Link
            href="/outbound"
            className="bg-hero text-hero-ink mt-6 inline-flex w-fit items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition-opacity hover:opacity-90"
          >
            Ver Outbound <ArrowRight className="size-4" />
          </Link>
        </div>

        <div className="bg-hero text-hero-ink rounded-3xl p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">Leads por dia</p>
              <p className="text-hero-muted text-xs">Redes que viraram lead, últimos 30 dias</p>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-semibold tracking-tight tabular-nums">
                {d.total30}
              </span>
              {d.variacao30 !== null ? (
                <span
                  className={cn(
                    "inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-medium",
                    d.variacao30 >= 0
                      ? "bg-emerald-400/15 text-emerald-300"
                      : "bg-red-400/15 text-red-300",
                  )}
                  title="Comparado aos 30 dias anteriores"
                >
                  {d.variacao30 >= 0 ? (
                    <ArrowUpRight className="size-3.5" />
                  ) : (
                    <ArrowDownRight className="size-3.5" />
                  )}
                  {Math.abs(d.variacao30)}%
                </span>
              ) : null}
            </div>
          </div>
          <div className="mt-4">
            <GraficoLeads data={d.ultimos30} />
          </div>
        </div>
      </section>

      <ResultadoDoMes mes={d.mes} f={d.funilMes} />
      <PipelineAgora porEtapa={d.porEtapa} />
    </div>
  );
}

/**
 * Funil do mês: uma barra por marco, todas medidas contra quem entrou, com a
 * passagem de um marco para o outro ao lado. Uma cor só (é tamanho, não
 * identidade); número e texto sempre na cor de texto.
 */
function ResultadoDoMes({ mes, f }: { mes: string; f: MonthFunnel }) {
  const marcos = [
    { nome: "Prospects", n: f.entraram, nota: "entraram na Lista" },
    { nome: "Abordados", n: f.abordados, nota: "receberam o primeiro toque" },
    { nome: "Viraram lead", n: f.reuniao, nota: "demonstraram interesse" },
    { nome: "Proposta", n: f.proposta, nota: "receberam proposta" },
    { nome: "Fechados", n: f.fechados, nota: "viraram cliente" },
  ];
  const base = Math.max(1, f.entraram);

  return (
    <section className="bg-surface border-line mt-4 rounded-3xl border p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2 className="text-ink text-[15px] font-semibold tracking-tight">Resultado de {mes}</h2>
          <p className="text-muted text-xs">Do dia 1º até agora</p>
        </div>
        <p className="text-muted text-sm">
          Leads que viraram cliente{" "}
          <span className="text-ink text-2xl font-semibold tabular-nums">
            {rate(f.fechados, f.reuniao) ?? 0}%
          </span>
        </p>
      </div>

      <ol className="mt-5 space-y-3">
        {marcos.map((m, i) => {
          const anterior = i > 0 ? marcos[i - 1] : undefined;
          const passagem = anterior ? rate(m.n, anterior.n) : null;
          return (
            <li
              key={m.nome}
              className="grid grid-cols-[7.5rem_1fr] items-center gap-3 sm:grid-cols-[10rem_1fr_8rem]"
            >
              <div>
                <p className="text-ink text-sm font-semibold">{m.nome}</p>
                <p className="text-faint hidden text-[11px] sm:block">{m.nota}</p>
              </div>
              <div className="flex items-center gap-3">
                <div className="bg-surface-2 h-7 flex-1 overflow-hidden rounded">
                  <div
                    className="bg-primary h-full rounded"
                    style={{ width: `${m.n === 0 ? 0 : Math.max(1.5, (m.n / base) * 100)}%` }}
                    title={`${m.nome}: ${m.n}`}
                  />
                </div>
                <span className="text-ink w-10 text-right text-lg font-semibold tabular-nums">
                  {m.n}
                </span>
              </div>
              <p className="text-muted col-start-2 text-xs tabular-nums sm:col-start-auto sm:text-right">
                {anterior
                  ? passagem === null
                    ? "sem base ainda"
                    : `${passagem}% de ${anterior.nome.toLowerCase()}`
                  : ""}
              </p>
            </li>
          );
        })}
      </ol>

      <div className="border-line mt-5 flex flex-wrap gap-x-6 gap-y-1 border-t pt-3 text-sm">
        <span className="text-muted">
          Descartados <span className="text-ink font-semibold tabular-nums">{f.descartados}</span>
        </span>
      </div>
    </section>
  );
}

/** Quantos leads estão em cada etapa agora, agrupados como no kanban. */
function PipelineAgora({ porEtapa }: { porEtapa: Record<string, number> }) {
  const blocos: { bloco: Bloco; etapas: (typeof ETAPAS)[number][] }[] = [];
  for (const e of ETAPAS) {
    const ultimo = blocos.at(-1);
    if (ultimo?.bloco === e.bloco) ultimo.etapas.push(e);
    else blocos.push({ bloco: e.bloco, etapas: [e] });
  }

  return (
    <section className="bg-surface border-line mt-4 rounded-3xl border p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-ink text-[15px] font-semibold tracking-tight">Pipeline agora</h2>
        <Link
          href="/outbound"
          className="text-muted hover:text-ink text-xs font-medium transition-colors"
        >
          Abrir Outbound
        </Link>
      </div>
      <div className="mt-4 space-y-4">
        {blocos.map(({ bloco, etapas }) => (
          <div key={bloco}>
            <p className="text-faint mb-2 text-[11px] font-semibold tracking-wider uppercase">
              {NOMES_BLOCO[bloco]}
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {etapas.map((e) => (
                <div key={e.chave} className="bg-surface-2 rounded-2xl px-4 py-3">
                  <p className="text-muted flex items-center gap-1.5 text-xs">
                    <span className={cn("size-1.5 rounded-full", e.cor)} />
                    {e.nome}
                  </p>
                  <p className="text-ink mt-1 text-2xl font-semibold tabular-nums">
                    {porEtapa[e.chave] ?? 0}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
