"use client";

/**
 * Seção "E-mails" da ficha do lead: a conversa por e-mail (enviados e
 * respostas) e os rascunhos com Aprovar e Descartar. Enquanto o lead está no
 * Outbound, cada resposta tem "É lead" e "Sem interesse".
 */
import { useCallback, useEffect, useState, useTransition } from "react";
import { cn } from "@/lib/utils";
import { infoEtapa, type Etapa } from "@/lib/domain/etapas";
import {
  aprovarAcao,
  classificarResposta,
  descartarAcao,
  emailsDoLeadAcao,
  type ResultadoAcao,
} from "../emails/actions";

type Email = Awaited<ReturnType<typeof emailsDoLeadAcao>>[number];

const dataHora = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

const ROTULO: Record<string, string> = {
  rascunho: "Rascunho para aprovar",
  enviando: "Enviando",
  enviado: "Enviado",
  falhou: "Falhou",
  recebido: "Resposta",
};

export function EmailsDoLead({
  leadId,
  etapa,
  versao,
}: {
  leadId: string;
  etapa: Etapa;
  versao: string;
}) {
  const podeClassificar = infoEtapa(etapa).quadro === "outbound" && etapa !== "descartado";
  const [emails, setEmails] = useState<Email[] | null>(null);
  const [aviso, setAviso] = useState<ResultadoAcao | null>(null);
  const [ocupado, iniciar] = useTransition();

  const carregar = useCallback(() => {
    void emailsDoLeadAcao(leadId).then(setEmails);
  }, [leadId]);

  // relê quando o lead muda (ex.: foi para E-mail 1 depois de um envio)
  useEffect(carregar, [carregar, versao]);

  function rodar(acao: () => Promise<ResultadoAcao>) {
    iniciar(async () => {
      setAviso(await acao());
      carregar();
    });
  }

  return (
    <section>
      <h3 className="mb-2 text-sm font-semibold">E-mails</h3>
      {aviso ? (
        <p className={cn("mb-2 text-xs", aviso.ok ? "text-muted" : "text-danger")}>
          {aviso.mensagem}
        </p>
      ) : null}
      {emails === null ? (
        <p className="text-faint text-sm">Carregando...</p>
      ) : emails.length === 0 ? (
        <p className="text-faint text-sm">Nenhum e-mail com este lead ainda.</p>
      ) : (
        <ol className="space-y-3">
          {emails.map((e) => (
            <li
              key={String(e.id)}
              className={cn(
                "rounded-lg border p-3 text-sm",
                e.direcao === "recebido" ? "border-primary-soft bg-primary-soft/40" : "border-line",
              )}
            >
              <p className="text-faint text-xs">
                {ROTULO[String(e.status)] ?? String(e.status)} ·{" "}
                {e.direcao === "recebido" ? `de ${e.de}` : `por ${e.criado_por ?? "agente"}`} ·{" "}
                {dataHora.format(new Date(String(e.recebido_em ?? e.enviado_em ?? e.criado_em)))}
              </p>
              <p className="mt-1 font-medium">{String(e.assunto) || "(sem assunto)"}</p>
              <pre className="text-muted mt-1 max-h-40 overflow-y-auto font-sans text-xs whitespace-pre-wrap">
                {String(e.corpo)}
              </pre>
              {e.pediu_saida ? <p className="text-danger mt-1 text-xs">Pediu para sair.</p> : null}
              {e.direcao === "recebido" && podeClassificar && !e.pediu_saida ? (
                <div className="mt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={ocupado}
                    onClick={() => rodar(() => classificarResposta(leadId, false))}
                    className="text-muted hover:text-ink h-8 rounded-lg px-3 text-xs disabled:opacity-50"
                  >
                    Sem interesse
                  </button>
                  <button
                    type="button"
                    disabled={ocupado}
                    onClick={() => rodar(() => classificarResposta(leadId, true))}
                    className="bg-primary text-primary-ink hover:bg-primary-hover h-8 rounded-lg px-3 text-xs font-medium disabled:opacity-50"
                  >
                    É lead (interessado)
                  </button>
                </div>
              ) : null}
              {e.erro && e.status !== "enviado" ? (
                <p className="text-danger mt-1 text-xs">{String(e.erro)}</p>
              ) : null}
              {e.status === "rascunho" ? (
                <div className="mt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={ocupado}
                    onClick={() => rodar(() => descartarAcao(String(e.id)))}
                    className="text-muted hover:text-danger h-8 rounded-lg px-3 text-xs disabled:opacity-50"
                  >
                    Descartar
                  </button>
                  <button
                    type="button"
                    disabled={ocupado}
                    onClick={() => rodar(() => aprovarAcao([String(e.id)]))}
                    className="bg-primary text-primary-ink hover:bg-primary-hover h-8 rounded-lg px-3 text-xs font-medium disabled:opacity-50"
                  >
                    Aprovar e enviar
                  </button>
                </div>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
