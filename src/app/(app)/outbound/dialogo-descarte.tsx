"use client";

/**
 * Janela que pede o motivo ao tirar um lead do caminho: Descartado (prospect
 * do Outbound) ou Perdido (lead do Comercial). O motivo vai para o cartão,
 * para o histórico e, depois, para o painel de perdas.
 */
import { useState } from "react";
import {
  MOTIVOS_DESCARTE,
  MOTIVO_NAO_CONTATAR,
  type Etapa,
  type MotivoDescarte,
} from "@/lib/domain/etapas";

export function DialogoDescarte({
  rede,
  para,
  aoCancelar,
  aoConfirmar,
}: {
  rede: string;
  para: Etapa;
  aoCancelar: () => void;
  aoConfirmar: (motivo: MotivoDescarte, texto?: string) => void;
}) {
  const [motivo, setMotivo] = useState<MotivoDescarte | null>(null);
  const [texto, setTexto] = useState("");
  const perdido = para === "perdido";

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-4 sm:items-center"
      onClick={aoCancelar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-descarte"
        className="bg-surface w-full max-w-sm rounded-xl p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="titulo-descarte" className="text-lg font-semibold">
          {perdido ? `Marcar ${rede} como perdido` : `Descartar ${rede}`}
        </h2>
        <p className="text-muted mt-1 text-sm">
          {perdido ? "Por que não fechou?" : "Por que esta rede saiu da prospecção?"}
        </p>

        <div className="mt-4 space-y-2">
          {MOTIVOS_DESCARTE.map((m) => (
            <label key={m} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="motivo"
                checked={motivo === m}
                onChange={() => setMotivo(m)}
                className="accent-[var(--primary)]"
              />
              {m}
            </label>
          ))}
        </div>

        {motivo === "Outro" ? (
          <input
            autoFocus
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Escreva o motivo"
            className="border-line bg-surface focus:border-primary mt-3 h-9 w-full rounded-lg border px-3 text-sm outline-none"
          />
        ) : null}

        {motivo === MOTIVO_NAO_CONTATAR ? (
          <p className="bg-danger-soft text-danger mt-3 rounded-lg px-3 py-2 text-xs">
            O lead fica marcado como não contatar e nunca mais volta para a abordagem.
          </p>
        ) : motivo && motivo !== "Fora do perfil" ? (
          <p className="text-muted mt-3 text-xs">O lead pode voltar para a Lista em 90 dias.</p>
        ) : null}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={aoCancelar}
            className="text-muted hover:text-ink h-9 rounded-lg px-4 text-sm"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!motivo}
            onClick={() => motivo && aoConfirmar(motivo, texto)}
            className="bg-primary text-primary-ink hover:bg-primary-hover h-9 rounded-lg px-4 text-sm font-medium disabled:opacity-50"
          >
            {perdido ? "Marcar como perdido" : "Descartar"}
          </button>
        </div>
      </div>
    </div>
  );
}
