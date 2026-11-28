"use client";

/**
 * Ficha do lead em gaveta lateral (tela cheia no celular): campos, botão
 * de WhatsApp, seletor "Mover para" e histórico de etapas.
 */
import { useEffect, useState } from "react";
import { ExternalLink, MessageCircle, X } from "lucide-react";
import { ETAPAS, infoEtapa, type Etapa } from "@/lib/domain/etapas";
import { linkWhatsApp, resumoLocal, type Lead, type MudancaEtapa } from "@/lib/domain/leads";
import { historicoDoLead } from "./actions";
import { EmailsDoLead } from "./emails-do-lead";

const dataHora = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const data = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export function FichaLead({
  lead,
  aoFechar,
  aoMover,
}: {
  lead: Lead;
  aoFechar: () => void;
  aoMover: (para: Etapa) => void;
}) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && aoFechar();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [aoFechar]);

  const [historico, setHistorico] = useState<MudancaEtapa[] | null>(null);

  // relê o histórico quando a etapa muda (o gatilho do banco grava a linha)
  useEffect(() => {
    let vivo = true;
    void historicoDoLead(lead.id).then((h) => vivo && setHistorico(h));
    return () => {
      vivo = false;
    };
  }, [lead.id, lead.etapaDesde]);

  const wa = linkWhatsApp(lead.whatsapp);

  return (
    <div className="fixed inset-0 z-30 flex justify-end bg-black/30" onClick={aoFechar}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`Ficha de ${lead.rede}`}
        className="bg-surface flex h-full w-full max-w-md flex-col shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-line flex items-start gap-3 border-b p-5">
          <div className="mr-auto">
            <h2 className="text-lg font-semibold">{lead.rede}</h2>
            <p className="text-muted text-sm">{resumoLocal(lead)}</p>
          </div>
          <button
            type="button"
            onClick={aoFechar}
            aria-label="Fechar"
            className="text-faint hover:text-ink"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-muted text-sm" htmlFor="mover-para">
              Etapa
            </label>
            <select
              id="mover-para"
              value={lead.etapa}
              onChange={(e) => aoMover(e.target.value as Etapa)}
              className="border-line bg-surface h-9 flex-1 rounded-lg border px-3 text-sm"
            >
              {ETAPAS.map((e) => (
                <option key={e.chave} value={e.chave}>
                  {e.nome}
                </option>
              ))}
            </select>
            {wa ? (
              <a
                href={wa}
                target="_blank"
                rel="noreferrer"
                className="flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-sm font-medium text-white hover:bg-emerald-700"
              >
                <MessageCircle className="size-4" /> WhatsApp
              </a>
            ) : null}
          </div>

          {lead.naoContatar ? (
            <p className="bg-danger-soft text-danger rounded-lg px-3 py-2 text-sm">
              Não contatar
              {lead.naoContatarEm ? ` desde ${data.format(new Date(lead.naoContatarEm))}` : ""}.
            </p>
          ) : null}

          <dl className="grid grid-cols-[8.5rem_1fr] gap-x-3 gap-y-2 text-sm">
            <Campo nome="Decisor" valor={[lead.decisor, lead.cargo].filter(Boolean).join(", ")} />
            <Campo nome="Nota de encaixe" valor={lead.nota != null ? String(lead.nota) : null} />
            <Campo nome="Motivo da nota" valor={lead.motivoNota} />
            <Campo nome="Unidades" valor={lead.unidades != null ? String(lead.unidades) : null} />
            <Campo nome="Investimento" valor={lead.investimentoFranqueado} />
            <Campo nome="Anuncia franquia" valor={lead.anunciaFranquia ? "Sim" : "Não"} />
            <Campo nome="Anúncio" valor={lead.linkAnuncio} link />
            <Campo nome="Site" valor={lead.site} link />
            <Campo nome="Seja franqueado" valor={lead.paginaFranquia} link />
            <Campo nome="WhatsApp" valor={lead.whatsapp} />
            <Campo nome="E-mail de expansão" valor={lead.emailExpansao} />
            <Campo nome="Fonte" valor={lead.fonte} />
            <Campo
              nome="Criado por"
              valor={`${lead.criadoPor} em ${data.format(new Date(lead.criadoEm))}`}
            />
            <Campo nome="Próximo passo" valor={lead.proximoPasso} />
            {lead.etapa === "descartado" || lead.etapa === "perdido" ? (
              <>
                <Campo nome="Motivo do descarte" valor={lead.motivoDescarte} />
                <Campo
                  nome="Voltar em"
                  valor={lead.voltarEm ? data.format(new Date(lead.voltarEm)) : "Nunca"}
                />
              </>
            ) : null}
          </dl>

          <EmailsDoLead leadId={lead.id} etapa={lead.etapa} versao={lead.etapaDesde} />

          <section>
            <h3 className="mb-2 text-sm font-semibold">Histórico de etapas</h3>
            {historico === null ? (
              <p className="text-faint text-sm">Carregando...</p>
            ) : historico.length === 0 ? (
              <p className="text-faint text-sm">Nenhuma mudança registrada ainda.</p>
            ) : (
              <ol className="space-y-2">
                {historico.map((h, i) => (
                  <li key={i} className="border-line border-l-2 pl-3 text-sm">
                    <p>
                      {h.de ? (
                        <>
                          {infoEtapa(h.de).nome} para <strong>{infoEtapa(h.para).nome}</strong>
                        </>
                      ) : (
                        <>
                          Entrou em <strong>{infoEtapa(h.para).nome}</strong>
                        </>
                      )}
                    </p>
                    <p className="text-faint text-xs">
                      {h.por ?? "Automático"} em {dataHora.format(new Date(h.em))}
                      {h.motivo ? `. Motivo: ${h.motivo}` : ""}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}

function Campo({
  nome,
  valor,
  link = false,
}: {
  nome: string;
  valor: string | null;
  link?: boolean;
}) {
  return (
    <>
      <dt className="text-muted">{nome}</dt>
      <dd className="min-w-0 break-words">
        {!valor ? (
          <span className="text-faint">Não informado</span>
        ) : link ? (
          <a
            href={valor}
            target="_blank"
            rel="noreferrer"
            className="text-primary inline-flex items-center gap-1 hover:underline"
          >
            {valor.replace(/^https?:\/\//, "")} <ExternalLink className="size-3" />
          </a>
        ) : (
          valor
        )}
      </dd>
    </>
  );
}
