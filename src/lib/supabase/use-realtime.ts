"use client";

/**
 * Tempo real do Supabase com reconexão, troca de token e recuperação do que
 * se perdeu (copiado do MIDIE360, onde já passou pelos problemas abaixo).
 */
import { useEffect, useRef } from "react";
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { obterToken } from "@/lib/supabase/token";

export type RealtimeChange = RealtimePostgresChangesPayload<Record<string, unknown>>;

export type RealtimeTable = {
  table: string;
  event?: "*" | "INSERT" | "UPDATE" | "DELETE";
  onChange: (payload: RealtimeChange) => void;
};

/**
 * Desiste de uma promessa que não responde. O login do Supabase no navegador
 * às vezes fica preso depois de trocar de aba; sem limite, quem espera por
 * ele trava junto e a tela só volta recarregando.
 */
export function comLimite<T>(promessa: PromiseLike<T>, ms = 8_000): Promise<T | null> {
  return Promise.race([
    Promise.resolve(promessa),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

/** Espera entre tentativas de reconexão: 1s, 2s, 4s… até 30s. */
function backoffMs(tentativa: number): number {
  return Math.min(30_000, 1_000 * 2 ** tentativa);
}

/**
 * Assina mudanças do Postgres e **mantém a assinatura viva**, que é a parte
 * que faltava quando cada tela montava o canal por conta própria.
 *
 * Três coisas derrubavam o tempo real em silêncio, e as três estão tratadas
 * aqui — o canal continuava dizendo "SUBSCRIBED" em todas elas, por isso
 * ninguém via erro nenhum e a saída era recarregar a página na mão:
 *
 * 1. **O token vencia.** O token do Supabase dura 1 hora. Quem chama
 *    `setAuth` só na montagem fica com o socket autenticado por um token
 *    velho; o RLS então para de liberar as linhas e os eventos somem. Aqui a
 *    gente reaplica o token a cada renovação (`onAuthStateChange`).
 * 2. **A conexão caía e ninguém refazia.** Wi-Fi oscilando, notebook
 *    suspenso, troca de rede: o canal vai para CHANNEL_ERROR/TIMED_OUT/CLOSED
 *    e ficava assim pra sempre. Agora reconecta com espera crescente, e volta
 *    na hora quando a aba reaparece ou a internet volta.
 * 3. **O buraco não era preenchido.** Mesmo reconectando, o que aconteceu
 *    enquanto estava fora nunca chegava. Por isso existe `onResync`, chamado
 *    em toda reconexão (nunca na primeira) e quando a aba volta a ficar
 *    visível: é ele que busca o que foi perdido.
 */
export function useRealtime({
  channel,
  tables,
  onResync,
  onStatus,
}: {
  channel: string;
  tables: RealtimeTable[];
  onResync?: () => void;
  /** Avisa se o canal está conectado; serve pra mostrar isso na tela. */
  onStatus?: (conectado: boolean) => void;
}) {
  // Os callbacks chegam como função nova a cada render; guardar em ref evita
  // desmontar e remontar o canal sem necessidade.
  const tablesRef = useRef(tables);
  const resyncRef = useRef(onResync);
  tablesRef.current = tables;
  resyncRef.current = onResync;
  const statusRef = useRef(onStatus);
  statusRef.current = onStatus;

  const chaveTabelas = tables.map((t) => `${t.table}:${t.event ?? "*"}`).join("|");

  useEffect(() => {
    const supabase = createClient();
    let atual: ReturnType<typeof supabase.channel> | null = null;
    let tentativa = 0;
    let religar: ReturnType<typeof setTimeout> | null = null;
    let primeiraConexao = true;
    let cancelado = false;

    function agendarReconexao() {
      if (cancelado || religar) return;
      religar = setTimeout(() => {
        religar = null;
        void conectar();
      }, backoffMs(tentativa++));
    }

    async function conectar() {
      if (cancelado) return;
      if (atual) {
        const velho = atual;
        atual = null;
        await supabase.removeChannel(velho);
      }

      // O token vem do cookie, não do login do supabase-js: aquele às vezes
      // trava depois de a aba ficar escondida, e o canal entrava sem token —
      // "conectado", mas o RLS não entregava nada até recarregar a página.
      const token = await comLimite(obterToken());
      if (cancelado) return;
      if (!token) {
        // Sem token não adianta assinar: tenta de novo daqui a pouco.
        agendarReconexao();
        return;
      }
      // `setAuth` é assíncrono: sem o await, o canal entrava antes do token
      // ser aplicado e o RLS não entregava nada até a página recarregar.
      await comLimite(supabase.realtime.setAuth(token));
      if (cancelado) return;

      let ch = supabase.channel(channel);
      for (const t of tablesRef.current) {
        ch = ch.on(
          "postgres_changes",
          { event: t.event ?? "*", schema: "public", table: t.table },
          (payload) => t.onChange(payload as RealtimeChange),
        );
      }

      const este = ch;
      atual = ch.subscribe((status) => {
        if (cancelado) return;
        // Ao reconectar, o canal velho é removido e avisa "CLOSED". Sem este
        // filtro esse aviso disparava outra reconexão, que removia o canal
        // novo, que avisava "CLOSED"... e o canal ficava caindo a cada
        // segundo para sempre, perdendo as mensagens no meio.
        if (atual !== este) return;
        if (status === "SUBSCRIBED") {
          statusRef.current?.(true);
          tentativa = 0;
          if (primeiraConexao) primeiraConexao = false;
          else resyncRef.current?.();
          return;
        }
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          statusRef.current?.(false);
          agendarReconexao();
        }
      });
    }

    void conectar();

    // Token renovado: o socket precisa saber, senão o RLS corta os eventos.
    const { data: auth } = supabase.auth.onAuthStateChange((evento, session) => {
      if (cancelado) return;
      if (evento === "TOKEN_REFRESHED" || evento === "SIGNED_IN") {
        if (session?.access_token) void supabase.realtime.setAuth(session.access_token);
      }
    });

    // A aba voltou (ou a internet): recupera o que passou enquanto esteve fora.
    function aoVoltar() {
      if (cancelado || document.visibilityState !== "visible") return;
      if (religar) {
        clearTimeout(religar);
        religar = null;
      }
      tentativa = 0;
      if (atual?.state === "joined") resyncRef.current?.();
      else void conectar();
    }
    function aoReconectarRede() {
      if (cancelado) return;
      tentativa = 0;
      void conectar();
    }

    document.addEventListener("visibilitychange", aoVoltar);
    window.addEventListener("online", aoReconectarRede);

    // Rede de segurança: se um evento se perder sem o canal acusar erro
    // nenhum, em no máximo um minuto a tela busca de novo o que falta.
    const conferencia = setInterval(() => {
      if (cancelado) return;
      // Reaplica o token do cookie: se a renovação do supabase-js travou, o
      // canal seguiria com um token vencido e pararia de receber.
      void obterToken().then((t) => {
        if (t && !cancelado) void supabase.realtime.setAuth(t);
      });
      if (atual?.state === "joined") resyncRef.current?.();
      else if (!religar) void conectar();
    }, 60_000);

    return () => {
      cancelado = true;
      clearInterval(conferencia);
      if (religar) clearTimeout(religar);
      document.removeEventListener("visibilitychange", aoVoltar);
      window.removeEventListener("online", aoReconectarRede);
      auth.subscription.unsubscribe();
      if (atual) void supabase.removeChannel(atual);
    };
  }, [channel, chaveTabelas]);
}
