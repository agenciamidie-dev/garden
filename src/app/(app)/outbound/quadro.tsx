"use client";

/**
 * Kanban usado pelos dois quadros: Outbound (prospects: Lista, cadência e
 * Descartado, de um funil) e Comercial (leads de todos os funis: Novo lead
 * até Fechado e Perdido). Arrastar muda a etapa; soltar em Descartado ou
 * Perdido pede o motivo. No celular, segurar o cartão por um instante começa o arrasto
 * (sem isso, rolar a tela arrastaria cartões sem querer), e a ficha tem um
 * seletor "Mover para" para quem preferir não arrastar.
 *
 * Toda mudança passa por `aplicarMudanca` (regra testada em
 * src/lib/domain/leads.ts). O cartão anda na hora e a gravação vai para o
 * servidor (`moverLead`); se o servidor recusar, o cartão volta e o motivo
 * aparece. O histórico é gravado pelo gatilho do banco.
 *
 * O que os agentes gravam aparece sozinho, sem recarregar
 * (`useLeadsAoVivo`: tempo real do Supabase + busca de novidades).
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  etapasDoQuadro,
  infoEtapa,
  NOMES_BLOCO,
  PEDEM_MOTIVO,
  type Bloco,
  type EtapaInfo,
  type Etapa,
  type PedidoDeMudanca,
  type Quadro as TipoQuadro,
} from "@/lib/domain/etapas";
import { aplicarMudanca, resumoLocal, tempoDesde, type Lead } from "@/lib/domain/leads";
import { useRouter } from "next/navigation";
import { useLeadsAoVivo } from "@/lib/leads/use-leads-ao-vivo";
import { moverLead } from "./actions";
import { DialogoDescarte } from "./dialogo-descarte";
import { FichaLead } from "./ficha-lead";
import { NovoLeadManual } from "./novo-lead";

const TEXTOS: Record<TipoQuadro, { titulo: string; vazio: string }> = {
  outbound: {
    titulo: "Outbound",
    vazio: "Nenhuma rede ainda. As redes que o Frank encontrar aparecem aqui.",
  },
  comercial: {
    titulo: "Comercial",
    vazio: "Nenhum lead ainda. Quem responder com interesse aparece aqui, em Novo lead.",
  },
};

/** Funil "todos": o Comercial recebe os leads de todos os funis. */
const TODOS = "todos";

export function Quadro({
  quadro,
  leadsIniciais,
  funis,
  usuario,
}: {
  quadro: TipoQuadro;
  leadsIniciais: Lead[];
  funis: { chave: string; nome: string }[];
  usuario: string;
}) {
  const [leads, setLeads] = useState<Lead[]>(leadsIniciais);
  const [funil, setFunil] = useState(
    quadro === "comercial" ? TODOS : (funis[0]?.chave ?? "prospeccao"),
  );
  const nomeDoFunil = useMemo(() => new Map(funis.map((f) => [f.chave, f.nome])), [funis]);
  const etapasVisiveis = useMemo(() => etapasDoQuadro(quadro), [quadro]);
  const [busca, setBusca] = useState("");
  const [arrastando, setArrastando] = useState<string | null>(null);
  // lead que vai para Descartado ou Perdido, esperando o motivo
  const [saindo, setSaindo] = useState<{ lead: Lead; para: Etapa } | null>(null);
  const [aberto, setAberto] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [, setTick] = useState(0);
  // soltar o cartão também gera um clique; isto evita abrir a ficha
  const acabouDeArrastar = useRef(false);

  useEffect(() => setLeads(leadsIniciais), [leadsIniciais]);

  const router = useRouter();
  useLeadsAoVivo({
    aoMudar: (novos) =>
      setLeads((cur) => {
        const porId = new Map(cur.map((l) => [l.id, l]));
        for (const n of novos) porId.set(n.id, n);
        return [...porId.values()];
      }),
    aoApagar: (id) => setLeads((cur) => cur.filter((l) => l.id !== id)),
    aoResincronizar: () => router.refresh(),
  });

  useEffect(() => {
    // "há 5 min" se atualiza sozinho
    const t = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!erro) return;
    const t = setTimeout(() => setErro(null), 5000);
    return () => clearTimeout(t);
  }, [erro]);

  const sensores = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 6 } }),
  );

  const visiveis = useMemo(() => {
    const termo = normalizar(busca);
    return leads.filter(
      (l) =>
        infoEtapa(l.etapa).quadro === quadro &&
        (funil === TODOS || l.funil === funil) &&
        (!termo ||
          normalizar(`${l.rede} ${l.decisor ?? ""} ${l.segmento} ${l.cidade}`).includes(termo)),
    );
  }, [leads, funil, busca, quadro]);

  const porEtapa = useMemo(() => {
    const m = new Map<Etapa, Lead[]>(etapasVisiveis.map((e) => [e.chave, []]));
    for (const l of visiveis) m.get(l.etapa)?.push(l);
    // mais antigo na etapa primeiro: é quem está esperando o próximo passo
    for (const lista of m.values()) lista.sort((a, b) => a.etapaDesde.localeCompare(b.etapaDesde));
    return m;
  }, [visiveis, etapasVisiveis]);

  const blocos = useMemo(() => {
    const grupos: { bloco: Bloco; etapas: EtapaInfo[] }[] = [];
    for (const e of etapasVisiveis) {
      const ultimo = grupos.at(-1);
      if (ultimo?.bloco === e.bloco) ultimo.etapas.push(e);
      else grupos.push({ bloco: e.bloco, etapas: [e] });
    }
    return grupos;
  }, [etapasVisiveis]);

  function trocar(novo: Lead) {
    setLeads((cur) => cur.map((l) => (l.id === novo.id ? novo : l)));
  }

  /** Confere a regra na hora; devolve false se a mudança não pode acontecer. */
  function mover(lead: Lead, pedido: PedidoDeMudanca): boolean {
    const r = aplicarMudanca(lead, pedido, usuario);
    if (!r.ok) {
      setErro(r.erro);
      return false;
    }
    trocar(r.lead);
    void moverLead(lead.id, pedido).then((res) => {
      if (res.ok) trocar(res.lead);
      else {
        trocar(lead);
        setErro(res.erro);
      }
    });
    return true;
  }

  function aoSoltar(e: DragEndEvent) {
    setArrastando(null);
    setTimeout(() => (acabouDeArrastar.current = false), 0);
    if (!e.over) return;
    const lead = leads.find((l) => l.id === String(e.active.id));
    const para = String(e.over.id) as Etapa;
    if (!lead || lead.etapa === para) return;
    if (PEDEM_MOTIVO.has(para)) {
      setSaindo({ lead, para });
      return;
    }
    mover(lead, { para });
  }

  function abrir(id: string) {
    if (!acabouDeArrastar.current) setAberto(id);
  }

  const leadArrastado = arrastando ? leads.find((l) => l.id === arrastando) : null;
  const leadAberto = aberto ? leads.find((l) => l.id === aberto) : null;

  return (
    <div className="flex h-full flex-col">
      <header className="border-line bg-surface flex flex-wrap items-center gap-3 border-b px-4 py-3 sm:px-6">
        <div className="mr-auto">
          <h1 className="text-xl font-semibold tracking-tight">{TEXTOS[quadro].titulo}</h1>
          <p className="text-muted text-sm">
            {busca.trim()
              ? `${visiveis.length} rede(s) encontradas`
              : visiveis.length === 0
                ? TEXTOS[quadro].vazio
                : `${visiveis.length} rede(s). Arraste os cartões entre as etapas.`}
          </p>
        </div>

        {quadro === "comercial" ? (
          <NovoLeadManual
            aoCriar={(novo) => setLeads((cur) => [...cur.filter((l) => l.id !== novo.id), novo])}
          />
        ) : null}

        <select
          value={funil}
          onChange={(e) => setFunil(e.target.value)}
          aria-label="Funil"
          className="border-line bg-surface h-9 rounded-lg border px-3 text-sm"
        >
          {quadro === "comercial" ? <option value={TODOS}>Todos os funis</option> : null}
          {funis.map((f) => (
            <option key={f.chave} value={f.chave}>
              {f.nome}
            </option>
          ))}
        </select>

        <div className="relative order-last w-full sm:order-none sm:w-64">
          <Search className="text-faint pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar rede, decisor ou cidade"
            aria-label="Buscar lead"
            className="border-line bg-surface focus:border-primary h-9 w-full rounded-lg border pr-9 pl-9 text-sm outline-none"
          />
          {busca ? (
            <button
              type="button"
              onClick={() => setBusca("")}
              aria-label="Limpar busca"
              className="text-faint hover:text-ink absolute top-1/2 right-3 -translate-y-1/2"
            >
              <X className="size-4" />
            </button>
          ) : null}
        </div>
      </header>

      {erro ? (
        <div
          role="alert"
          className="bg-danger-soft text-danger fixed bottom-4 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-lg px-4 py-3 text-sm shadow-lg"
        >
          {erro}
        </div>
      ) : null}

      <DndContext
        id="pipeline"
        sensors={sensores}
        collisionDetection={closestCorners}
        onDragStart={(e) => {
          setArrastando(String(e.active.id));
          acabouDeArrastar.current = true;
        }}
        onDragEnd={aoSoltar}
        onDragCancel={() => {
          setArrastando(null);
          setTimeout(() => (acabouDeArrastar.current = false), 0);
        }}
      >
        {/* scroll-px: sem ele, o encaixe da rolagem (snap) grudava a primeira coluna no menu */}
        <div className="flex flex-1 snap-x scroll-px-4 gap-5 overflow-x-auto px-4 py-4 sm:scroll-px-6 sm:px-6">
          {blocos.map(({ bloco, etapas }) => (
            <section key={bloco} className="flex shrink-0 flex-col">
              <h2 className="text-faint mb-2 px-1 text-[11px] font-semibold tracking-wider uppercase">
                {NOMES_BLOCO[bloco]}
              </h2>
              <div className="flex min-h-0 flex-1 gap-3">
                {etapas.map((e) => (
                  <Coluna
                    key={e.chave}
                    etapa={e.chave}
                    nome={e.nome}
                    cor={e.cor}
                    total={porEtapa.get(e.chave)?.length ?? 0}
                  >
                    {(porEtapa.get(e.chave) ?? []).map((l) => (
                      <CartaoArrastavel
                        key={l.id}
                        lead={l}
                        funil={quadro === "comercial" ? nomeDoFunil.get(l.funil) : undefined}
                        apagado={arrastando === l.id}
                        aoAbrir={abrir}
                      />
                    ))}
                  </Coluna>
                ))}
              </div>
            </section>
          ))}
        </div>

        <DragOverlay>
          {leadArrastado ? <Cartao lead={leadArrastado} flutuando /> : null}
        </DragOverlay>
      </DndContext>

      {saindo ? (
        <DialogoDescarte
          rede={saindo.lead.rede}
          para={saindo.para}
          aoCancelar={() => setSaindo(null)}
          aoConfirmar={(motivoDescarte, motivoTexto) => {
            if (mover(saindo.lead, { para: saindo.para, motivoDescarte, motivoTexto })) {
              setSaindo(null);
            }
          }}
        />
      ) : null}

      {leadAberto ? (
        <FichaLead
          lead={leadAberto}
          aoFechar={() => setAberto(null)}
          aoMover={(para) => {
            if (PEDEM_MOTIVO.has(para)) setSaindo({ lead: leadAberto, para });
            else mover(leadAberto, { para });
          }}
        />
      ) : null}
    </div>
  );
}

function normalizar(t: string) {
  return t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

function Coluna({
  etapa,
  nome,
  cor,
  total,
  children,
}: {
  etapa: Etapa;
  nome: string;
  cor: string;
  total: number;
  children: ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: etapa });
  return (
    <div className="bg-surface-2 flex w-[17rem] shrink-0 snap-start flex-col rounded-xl">
      <div className="flex items-center gap-2 px-3 py-2.5">
        <span className={cn("size-2 rounded-full", cor)} />
        <span className="text-sm font-medium">{nome}</span>
        <span className="bg-surface text-muted ml-auto rounded-full px-2 py-0.5 text-xs font-medium">
          {total}
        </span>
      </div>
      <div
        ref={setNodeRef}
        className={cn(
          "flex-1 space-y-2 overflow-y-auto rounded-b-xl p-2 transition-colors",
          isOver && "bg-primary-soft",
        )}
      >
        {children}
        {total === 0 ? <p className="text-faint py-8 text-center text-xs">Vazio</p> : null}
      </div>
    </div>
  );
}

function CartaoArrastavel({
  lead,
  funil,
  apagado,
  aoAbrir,
}: {
  lead: Lead;
  /** nome do funil de origem (só no Comercial, que junta todos) */
  funil?: string;
  apagado: boolean;
  aoAbrir: (id: string) => void;
}) {
  const { setNodeRef, listeners, attributes, transform } = useDraggable({ id: lead.id });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={() => aoAbrir(lead.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter") aoAbrir(lead.id);
      }}
      role="button"
      tabIndex={0}
      aria-label={`Abrir ${lead.rede}`}
      style={{ transform: CSS.Translate.toString(transform) }}
      className={cn("cursor-pointer outline-none select-none", apagado && "opacity-40")}
    >
      <Cartao lead={lead} funil={funil} />
    </div>
  );
}

function corNota(nota: number) {
  if (nota >= 85) return "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300";
  if (nota >= 70) return "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300";
  return "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
}

function Cartao({
  lead,
  funil,
  flutuando = false,
}: {
  lead: Lead;
  funil?: string;
  flutuando?: boolean;
}) {
  return (
    <div
      className={cn(
        "border-line bg-surface rounded-lg border p-3 shadow-sm transition-shadow hover:shadow-md",
        flutuando && "ring-primary rotate-2 shadow-lg ring-2",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[15px] leading-snug font-semibold">{lead.rede}</p>
        {lead.nota != null ? (
          <span
            className={cn(
              "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold",
              corNota(lead.nota),
            )}
            title="Nota de encaixe"
          >
            {lead.nota}
          </span>
        ) : null}
      </div>
      <p className="text-muted mt-1 text-[13px]">
        {[resumoLocal(lead), lead.unidades ? `${lead.unidades} un.` : ""]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {lead.decisor ? (
        <p className="mt-1 text-[13px]">
          {lead.decisor}
          {lead.cargo ? <span className="text-muted">, {lead.cargo}</span> : null}
        </p>
      ) : null}
      {PEDEM_MOTIVO.has(lead.etapa) && lead.motivoDescarte ? (
        <p className="text-danger mt-1 text-xs">{lead.motivoDescarte}</p>
      ) : null}
      <p className="text-faint mt-2 text-xs">
        {funil ? `${funil} · ` : ""}Nesta etapa {tempoDesde(lead.etapaDesde)}
      </p>
    </div>
  );
}
