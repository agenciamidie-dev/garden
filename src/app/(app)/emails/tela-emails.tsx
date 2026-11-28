"use client";

/**
 * Tela de E-mails: aba "Para aprovar" (rascunhos dos agentes, com Aprovar e
 * Descartar) e aba "Respostas" (respostas dos leads; o resto da caixa fica
 * só no Titan).
 */
import { useState, useTransition } from "react";
import Link from "next/link";
import { Check, Inbox, RefreshCw, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  aprovarAcao,
  classificarResposta,
  descartarAcao,
  lerRespostasAcao,
  type ResultadoAcao,
} from "./actions";
import { ehEtapa, infoEtapa } from "@/lib/domain/etapas";

export type EmailNaTela = {
  id: string;
  leadId: string | null;
  rede: string | null;
  /** etapa atual do lead (para saber se ainda dá para classificar a resposta) */
  etapaLead: string | null;
  assunto: string;
  corpo: string;
  de: string | null;
  para: string | null;
  criadoPor: string | null;
  erro: string | null;
  quando: string;
  pediuSaida: boolean;
};

const dataHora = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

export function TelaEmails({
  aba,
  rascunhos,
  respostas,
  restantes,
  limite,
}: {
  aba: "aprovar" | "respostas";
  rascunhos: EmailNaTela[];
  respostas: EmailNaTela[];
  restantes: number;
  limite: number;
}) {
  const [aviso, setAviso] = useState<ResultadoAcao | null>(null);
  const [ocupado, iniciar] = useTransition();

  function rodar(acao: () => Promise<ResultadoAcao>) {
    iniciar(async () => setAviso(await acao()));
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-8 sm:py-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">E-mails</h1>
          <p className="text-muted mt-1 text-sm">
            Caixa contato@agenciamidie.com. Restam{" "}
            <span className="text-ink font-semibold">
              {restantes} de {limite}
            </span>{" "}
            envios hoje.
          </p>
        </div>
        <button
          type="button"
          disabled={ocupado}
          onClick={() => rodar(lerRespostasAcao)}
          className="border-line bg-surface hover:bg-surface-2 flex h-9 items-center gap-2 rounded-lg border px-3 text-sm disabled:opacity-60"
        >
          <RefreshCw className={cn("size-4", ocupado && "animate-spin")} /> Ler respostas agora
        </button>
      </header>

      <nav className="border-line mb-5 flex gap-1 border-b">
        {(
          [
            ["aprovar", `Para aprovar (${rascunhos.length})`],
            ["respostas", `Respostas (${respostas.length})`],
          ] as const
        ).map(([chave, nome]) => (
          <Link
            key={chave}
            href={chave === "aprovar" ? "/emails" : "/emails?aba=respostas"}
            className={cn(
              "-mb-px border-b-2 px-3 py-2 text-sm",
              aba === chave
                ? "border-primary text-ink font-semibold"
                : "text-muted hover:text-ink border-transparent",
            )}
          >
            {nome}
          </Link>
        ))}
      </nav>

      {aviso ? (
        <p
          role="status"
          className={cn(
            "mb-4 rounded-lg px-3 py-2 text-sm",
            aviso.ok ? "bg-primary-soft text-ink" : "bg-danger-soft text-danger",
          )}
        >
          {aviso.mensagem}
        </p>
      ) : null}

      {aba === "aprovar" ? (
        rascunhos.length === 0 ? (
          <Vazio texto="Nenhum e-mail esperando aprovação." />
        ) : (
          <>
            <div className="mb-4 flex justify-end">
              <button
                type="button"
                disabled={ocupado || restantes === 0}
                onClick={() => rodar(() => aprovarAcao("todos"))}
                className="bg-primary text-primary-ink hover:bg-primary-hover flex h-9 items-center gap-2 rounded-lg px-4 text-sm font-medium disabled:opacity-50"
              >
                <Check className="size-4" /> Aprovar todos ({Math.min(rascunhos.length, restantes)}{" "}
                hoje)
              </button>
            </div>
            <ul className="space-y-3">
              {rascunhos.map((e) => (
                <li key={e.id} className="bg-surface border-line rounded-2xl border p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-muted text-xs">
                        Para {e.rede ?? "lead"} ({e.para}) · por {e.criadoPor} ·{" "}
                        {dataHora.format(new Date(e.quando))}
                      </p>
                      <p className="mt-1 font-semibold">{e.assunto}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={ocupado}
                        onClick={() => rodar(() => descartarAcao(e.id))}
                        className="text-muted hover:text-danger flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm disabled:opacity-50"
                      >
                        <Trash2 className="size-4" /> Descartar
                      </button>
                      <button
                        type="button"
                        disabled={ocupado || restantes === 0}
                        onClick={() => rodar(() => aprovarAcao([e.id]))}
                        className="bg-primary text-primary-ink hover:bg-primary-hover flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium disabled:opacity-50"
                      >
                        <Check className="size-4" /> Aprovar
                      </button>
                    </div>
                  </div>
                  <pre className="bg-surface-2 mt-3 max-h-72 overflow-y-auto rounded-lg p-3 font-sans text-sm whitespace-pre-wrap">
                    {e.corpo}
                  </pre>
                  {e.erro ? <p className="text-danger mt-2 text-xs">{e.erro}</p> : null}
                </li>
              ))}
            </ul>
          </>
        )
      ) : respostas.length === 0 ? (
        <Vazio texto="Nenhuma resposta ainda. Use Ler respostas agora para conferir a caixa." />
      ) : (
        <ul className="space-y-3">
          {respostas.map((e) => (
            <li key={e.id} className="bg-surface border-line rounded-2xl border p-5">
              <p className="text-muted text-xs">
                De {e.de} · {dataHora.format(new Date(e.quando))} ·{" "}
                {e.rede ? (
                  <span className="text-ink font-medium">{e.rede}</span>
                ) : (
                  <span className="text-danger">sem lead ligado</span>
                )}
              </p>
              <p className="mt-1 font-semibold">{e.assunto || "(sem assunto)"}</p>
              {e.pediuSaida ? (
                <p className="bg-danger-soft text-danger mt-2 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium">
                  Pediu para sair: lead marcado como não contatar
                </p>
              ) : null}
              <Classificar
                leadId={e.leadId}
                etapa={e.etapaLead}
                ocupado={ocupado}
                aoClicar={(interessado) =>
                  e.leadId && rodar(() => classificarResposta(e.leadId!, interessado))
                }
              />
              <pre className="bg-surface-2 mt-3 max-h-72 overflow-y-auto rounded-lg p-3 font-sans text-sm whitespace-pre-wrap">
                {e.corpo}
              </pre>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Vazio({ texto }: { texto: string }) {
  return (
    <div className="text-muted flex flex-col items-center gap-2 rounded-2xl border border-dashed border-[var(--line)] py-16 text-sm">
      <Inbox className="size-6" />
      {texto}
    </div>
  );
}

/**
 * "É lead" / "Sem interesse" para uma resposta. Só aparece enquanto o lead
 * está no Outbound (Lista ou cadência); depois mostra onde ele está.
 */
function Classificar({
  leadId,
  etapa,
  ocupado,
  aoClicar,
}: {
  leadId: string | null;
  etapa: string | null;
  ocupado: boolean;
  aoClicar: (interessado: boolean) => void;
}) {
  if (!leadId || !etapa || !ehEtapa(etapa)) return null;
  const info = infoEtapa(etapa);
  if (info.quadro === "comercial" || etapa === "descartado") {
    return <p className="text-muted mt-2 text-xs">Agora em: {info.nome}</p>;
  }
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <button
        type="button"
        disabled={ocupado}
        onClick={() => aoClicar(true)}
        className="bg-primary text-primary-ink hover:bg-primary-hover h-9 rounded-lg px-3 text-sm font-medium disabled:opacity-50"
      >
        É lead (interessado)
      </button>
      <button
        type="button"
        disabled={ocupado}
        onClick={() => aoClicar(false)}
        className="border-line text-muted hover:text-ink h-9 rounded-lg border px-3 text-sm disabled:opacity-50"
      >
        Sem interesse
      </button>
    </div>
  );
}
