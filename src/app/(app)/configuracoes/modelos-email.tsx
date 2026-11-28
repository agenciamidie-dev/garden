"use client";

/**
 * Aba E-mails de Configurações: os modelos em rotação de cada toque (até 3
 * ativos), com os números de cada um, e o formulário para criar e editar.
 * A prévia mostra o texto preenchido com um lead de exemplo.
 */
import { useState, useTransition } from "react";
import { Pencil, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { RODAPE_SAIR } from "@/lib/domain/email";
import {
  MAX_ATIVOS_POR_TOQUE,
  NOME_TOQUE,
  preencher,
  TOQUES,
  VARIAVEIS,
  type Toque,
} from "@/lib/domain/modelos";
import { alternarAtivo, salvarModelo, type ResultadoModelo } from "./actions";

export type ModeloNaTela = {
  id: string;
  nome: string;
  toque: Toque;
  assunto: string;
  corpo: string;
  ativo: boolean;
  criadoPor: string;
  enviados: number;
  respondidos: number;
  taxa: number | null;
  viraramLead: number;
  pediramSaida: number;
};

const EXEMPLO = {
  decisor: "Ana Souza",
  rede: "Rede Exemplo",
  segmento: "Alimentação",
  cidade: "Recife",
  uf: "PE",
  unidades: 40,
};

type Formulario = { id: string | null; nome: string; toque: Toque; assunto: string; corpo: string };

export function ModelosEmail({
  modelos,
  whatsapp,
}: {
  modelos: ModeloNaTela[];
  /** WhatsApp comercial, para a prévia do {{link_whatsapp}} */
  whatsapp: string | null;
}) {
  const [form, setForm] = useState<Formulario | null>(null);
  const [aviso, setAviso] = useState<ResultadoModelo | null>(null);
  const [ocupado, iniciar] = useTransition();

  function rodar(acao: () => Promise<ResultadoModelo>, aoDarCerto?: () => void) {
    iniciar(async () => {
      const r = await acao();
      setAviso(r);
      if (r.ok) aoDarCerto?.();
    });
  }

  return (
    <div>
      <p className="text-muted mb-5 text-sm">
        Modelos usados em rotação pelos agentes. Cada toque da cadência pode ter até{" "}
        {MAX_ATIVOS_POR_TOQUE} modelos ativos; o Garden reveza entre eles para a comparação ser
        justa. O rodapé de descadastro entra sozinho.
      </p>

      {aviso ? (
        <div
          role="status"
          className={cn(
            "mb-4 rounded-lg px-3 py-2 text-sm",
            aviso.ok ? "bg-primary-soft text-ink" : "bg-danger-soft text-danger",
          )}
        >
          {aviso.mensagem}
          {aviso.erros?.length ? (
            <ul className="mt-1 list-disc pl-5">
              {aviso.erros.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {TOQUES.map((toque) => {
        const doToque = modelos.filter((m) => m.toque === toque);
        const ativos = doToque.filter((m) => m.ativo).length;
        return (
          <section key={toque} className="mb-8">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">
                {NOME_TOQUE[toque]}{" "}
                <span className="text-muted text-sm font-normal">
                  ({ativos} de {MAX_ATIVOS_POR_TOQUE} ativos)
                </span>
              </h2>
              <button
                type="button"
                onClick={() => {
                  setAviso(null);
                  setForm({ id: null, nome: "", toque, assunto: "", corpo: "" });
                }}
                className="bg-primary text-primary-ink hover:bg-primary-hover flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium"
              >
                <Plus className="size-4" /> Novo modelo
              </button>
            </div>

            {doToque.length === 0 ? (
              <p className="text-faint rounded-2xl border border-dashed border-[var(--line)] py-8 text-center text-sm">
                Nenhum modelo para o {NOME_TOQUE[toque]} ainda.
              </p>
            ) : (
              <div className="bg-surface border-line overflow-x-auto rounded-2xl border">
                <table className="w-full min-w-[640px] text-sm">
                  <thead className="text-muted text-left text-xs">
                    <tr className="border-line border-b">
                      <th className="px-4 py-2.5 font-medium">Modelo</th>
                      <th className="px-3 py-2.5 text-right font-medium">Enviados</th>
                      <th className="px-3 py-2.5 text-right font-medium">Respostas</th>
                      <th className="px-3 py-2.5 text-right font-medium">Taxa</th>
                      <th className="px-3 py-2.5 text-right font-medium">Viraram lead</th>
                      <th className="px-3 py-2.5 text-right font-medium">Pediram saída</th>
                      <th className="px-4 py-2.5 text-right font-medium">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {doToque.map((m) => (
                      <tr key={m.id} className="border-line border-b last:border-0">
                        <td className="px-4 py-3">
                          <p className={cn("font-medium", !m.ativo && "text-muted")}>
                            {m.nome}
                            {!m.ativo ? (
                              <span className="bg-surface-2 text-muted ml-2 rounded-full px-2 py-0.5 text-[11px]">
                                desativado
                              </span>
                            ) : null}
                          </p>
                          <p className="text-faint mt-0.5 max-w-xs truncate text-xs">{m.assunto}</p>
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">{m.enviados}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{m.respondidos}</td>
                        <td className="px-3 py-3 text-right font-semibold tabular-nums">
                          {m.taxa === null ? "sem envio" : `${m.taxa}%`}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">{m.viraramLead}</td>
                        <td className="px-3 py-3 text-right tabular-nums">{m.pediramSaida}</td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-1">
                            <button
                              type="button"
                              aria-label={`Editar ${m.nome}`}
                              onClick={() => {
                                setAviso(null);
                                setForm({
                                  id: m.id,
                                  nome: m.nome,
                                  toque: m.toque,
                                  assunto: m.assunto,
                                  corpo: m.corpo,
                                });
                              }}
                              className="text-muted hover:text-ink grid size-8 place-items-center rounded-lg"
                            >
                              <Pencil className="size-4" />
                            </button>
                            <button
                              type="button"
                              disabled={ocupado}
                              onClick={() => rodar(() => alternarAtivo(m.id, !m.ativo))}
                              className="border-line text-muted hover:text-ink h-8 rounded-lg border px-2.5 text-xs disabled:opacity-50"
                            >
                              {m.ativo ? "Desativar" : "Ativar"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        );
      })}

      <p className="text-faint text-xs">
        Taxa = e-mails do modelo que receberam resposta, sobre os enviados. Compare modelos do mesmo
        toque e só conclua com dezenas de envios em cada um.
      </p>

      {form ? (
        <FormularioModelo
          form={form}
          ocupado={ocupado}
          aoMudar={setForm}
          aoCancelar={() => setForm(null)}
          aoSalvar={() =>
            rodar(
              () =>
                salvarModelo(form.id, {
                  nome: form.nome,
                  toque: form.toque,
                  assunto: form.assunto,
                  corpo: form.corpo,
                }),
              () => setForm(null),
            )
          }
          erro={aviso && !aviso.ok ? aviso : null}
          whatsapp={whatsapp}
        />
      ) : null}
    </div>
  );
}

function FormularioModelo({
  form,
  ocupado,
  erro,
  whatsapp,
  aoMudar,
  aoCancelar,
  aoSalvar,
}: {
  form: Formulario;
  ocupado: boolean;
  erro: ResultadoModelo | null;
  whatsapp: string | null;
  aoMudar: (f: Formulario) => void;
  aoCancelar: () => void;
  aoSalvar: () => void;
}) {
  const campo =
    "border-line bg-surface focus:border-primary w-full rounded-lg border px-3 text-sm outline-none";
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/30" onClick={aoCancelar}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={form.id ? "Editar modelo" : "Novo modelo"}
        className="bg-surface flex h-full w-full max-w-2xl flex-col shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-line border-b p-5">
          <h2 className="text-lg font-semibold">{form.id ? "Editar modelo" : "Novo modelo"}</h2>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
            <label className="text-sm">
              <span className="text-muted mb-1 block text-xs">Nome (para comparar)</span>
              <input
                value={form.nome}
                onChange={(e) => aoMudar({ ...form, nome: e.target.value })}
                placeholder="Ex.: Curto e direto"
                className={cn(campo, "h-9")}
              />
            </label>
            <label className="text-sm">
              <span className="text-muted mb-1 block text-xs">Toque</span>
              <select
                value={form.toque}
                onChange={(e) => aoMudar({ ...form, toque: e.target.value as Toque })}
                className={cn(campo, "h-9")}
              >
                {TOQUES.map((t) => (
                  <option key={t} value={t}>
                    {NOME_TOQUE[t]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="block text-sm">
            <span className="text-muted mb-1 block text-xs">Assunto</span>
            <input
              value={form.assunto}
              onChange={(e) => aoMudar({ ...form, assunto: e.target.value })}
              placeholder="Ex.: Expansão da {{rede}} com Meta Ads"
              className={cn(campo, "h-9")}
            />
          </label>
          <label className="block text-sm">
            <span className="text-muted mb-1 block text-xs">Corpo (texto simples)</span>
            <textarea
              value={form.corpo}
              onChange={(e) => aoMudar({ ...form, corpo: e.target.value })}
              rows={10}
              placeholder={"Olá, {{primeiro_nome}}!\n\n..."}
              className={cn(campo, "py-2 leading-relaxed")}
            />
          </label>
          <p className="text-faint text-xs">
            Variáveis:{" "}
            {Object.entries(VARIAVEIS).map(([k, v], i) => (
              <span key={k}>
                {i ? ", " : ""}
                <code className="text-muted">{`{{${k}}}`}</code> ({v})
              </span>
            ))}
            .
          </p>

          <div>
            <p className="text-muted mb-1 text-xs">Prévia com um lead de exemplo</p>
            <div className="bg-surface-2 rounded-lg p-3 text-sm">
              <p className="font-semibold">
                {preencher(form.assunto, { ...EXEMPLO, whatsappComercial: whatsapp }) ||
                  "(sem assunto)"}
              </p>
              <pre className="mt-2 font-sans whitespace-pre-wrap">
                {preencher(form.corpo, { ...EXEMPLO, whatsappComercial: whatsapp })}
                {"\n\n"}
                <span className="text-faint">{RODAPE_SAIR}</span>
              </pre>
            </div>
          </div>

          {erro ? (
            <div className="bg-danger-soft text-danger rounded-lg px-3 py-2 text-sm">
              {erro.mensagem}
              {erro.erros?.length ? (
                <ul className="mt-1 list-disc pl-5">
                  {erro.erros.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>
        <div className="border-line flex justify-end gap-2 border-t p-4">
          <button
            type="button"
            onClick={aoCancelar}
            className="text-muted hover:text-ink h-9 rounded-lg px-4 text-sm"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={ocupado}
            onClick={aoSalvar}
            className="bg-primary text-primary-ink hover:bg-primary-hover h-9 rounded-lg px-4 text-sm font-medium disabled:opacity-50"
          >
            {ocupado ? "Salvando..." : "Salvar modelo"}
          </button>
        </div>
      </aside>
    </div>
  );
}
