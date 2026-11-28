"use client";

/**
 * Botão e formulário "Novo lead" do Comercial: cadastro manual de quem
 * entrou em contato (por e-mail, indicação...). O lead entra direto em Novo
 * lead. Se a rede já existir no Garden, mostra onde ela está e oferece
 * trazer para Novo lead.
 */
import { useState, useTransition } from "react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { ehEtapa, infoEtapa } from "@/lib/domain/etapas";
import type { Lead } from "@/lib/domain/leads";
import { criarLeadManual, moverLead, type RespostaNovoLead } from "./actions";

const VAZIO = {
  rede: "",
  decisor: "",
  cargo: "",
  email_expansao: "",
  whatsapp: "",
  segmento: "",
  cidade: "",
  uf: "",
  unidades: "",
  site: "",
  fonte: "Entrou em contato por e-mail",
};

type Campos = typeof VAZIO;

const ROTULOS: { chave: keyof Campos; nome: string; dica?: string; meia?: boolean }[] = [
  { chave: "rede", nome: "Rede (franqueadora) *" },
  { chave: "decisor", nome: "Nome do contato", meia: true },
  { chave: "cargo", nome: "Cargo", meia: true },
  { chave: "email_expansao", nome: "E-mail", meia: true },
  { chave: "whatsapp", nome: "WhatsApp", dica: "(11) 99999-0000", meia: true },
  { chave: "segmento", nome: "Segmento", meia: true },
  { chave: "unidades", nome: "Unidades", meia: true },
  { chave: "cidade", nome: "Cidade da sede", meia: true },
  { chave: "uf", nome: "UF", dica: "SP", meia: true },
  { chave: "site", nome: "Site" },
  { chave: "fonte", nome: "Como chegou" },
];

export function NovoLeadManual({ aoCriar }: { aoCriar: (lead: Lead) => void }) {
  const [aberto, setAberto] = useState(false);
  const [campos, setCampos] = useState<Campos>(VAZIO);
  const [observacao, setObservacao] = useState("");
  const [resultado, setResultado] = useState<RespostaNovoLead | null>(null);
  const [ocupado, iniciar] = useTransition();

  function fechar() {
    setAberto(false);
    setCampos(VAZIO);
    setObservacao("");
    setResultado(null);
  }

  function salvar() {
    iniciar(async () => {
      const r = await criarLeadManual(campos, observacao);
      setResultado(r);
      if (r.ok) {
        aoCriar(r.lead);
        fechar();
      }
    });
  }

  function trazerExistente(id: string) {
    iniciar(async () => {
      const r = await moverLead(id, { para: "novo_lead" });
      if (r.ok) {
        aoCriar(r.lead);
        fechar();
      } else setResultado({ ok: false, erro: r.erro });
    });
  }

  const campo =
    "border-line bg-surface focus:border-primary h-9 w-full rounded-lg border px-3 text-sm outline-none";
  const existente = resultado && !resultado.ok ? resultado.existente : undefined;
  const etapaExistente = existente && ehEtapa(existente.etapa) ? infoEtapa(existente.etapa) : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="bg-primary text-primary-ink hover:bg-primary-hover flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium"
      >
        <Plus className="size-4" /> Novo lead
      </button>

      {aberto ? (
        <div className="fixed inset-0 z-40 flex justify-end bg-black/30" onClick={fechar}>
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Novo lead"
            className="bg-surface flex h-full w-full max-w-lg flex-col shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="border-line border-b p-5">
              <h2 className="text-lg font-semibold">Novo lead</h2>
              <p className="text-muted mt-1 text-sm">
                Para quem entrou em contato com a MIDIE. Entra direto em Novo lead.
              </p>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              <div className="grid grid-cols-2 gap-3">
                {ROTULOS.map((r) => (
                  <label
                    key={r.chave}
                    className={cn("text-sm", r.meia ? "col-span-1" : "col-span-2")}
                  >
                    <span className="text-muted mb-1 block text-xs">{r.nome}</span>
                    <input
                      value={campos[r.chave]}
                      onChange={(e) => setCampos({ ...campos, [r.chave]: e.target.value })}
                      placeholder={r.dica}
                      inputMode={r.chave === "unidades" ? "numeric" : undefined}
                      className={campo}
                    />
                  </label>
                ))}
                <label className="col-span-2 text-sm">
                  <span className="text-muted mb-1 block text-xs">
                    O que a pessoa disse (vai para o histórico)
                  </span>
                  <textarea
                    value={observacao}
                    onChange={(e) => setObservacao(e.target.value)}
                    rows={4}
                    className={cn(campo, "h-auto py-2")}
                  />
                </label>
              </div>

              {resultado && !resultado.ok ? (
                <div className="bg-danger-soft text-danger mt-4 rounded-lg px-3 py-2 text-sm">
                  {resultado.erro}
                  {resultado.erros?.length ? (
                    <ul className="mt-1 list-disc pl-5">
                      {resultado.erros.map((e) => (
                        <li key={e}>{e}</li>
                      ))}
                    </ul>
                  ) : null}
                  {existente && etapaExistente ? (
                    <div className="mt-2">
                      <p className="text-ink">Hoje ela está em: {etapaExistente.nome}.</p>
                      {etapaExistente.quadro === "outbound" ? (
                        <button
                          type="button"
                          disabled={ocupado}
                          onClick={() => trazerExistente(existente.id)}
                          className="bg-primary text-primary-ink mt-2 h-8 rounded-lg px-3 text-xs font-medium disabled:opacity-50"
                        >
                          Trazer para Novo lead
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
            <div className="border-line flex justify-end gap-2 border-t p-4">
              <button
                type="button"
                onClick={fechar}
                className="text-muted hover:text-ink h-9 rounded-lg px-4 text-sm"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={ocupado || !campos.rede.trim()}
                onClick={salvar}
                className="bg-primary text-primary-ink hover:bg-primary-hover h-9 rounded-lg px-4 text-sm font-medium disabled:opacity-50"
              >
                {ocupado ? "Salvando..." : "Criar lead"}
              </button>
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}
