"use client";

/**
 * Mantém a lista de leads da tela em dia sem recarregar, por dois caminhos
 * ao mesmo tempo (igual às Conversas do MIDIE360):
 *
 * 1. Tempo real do Supabase: o cartão aparece na hora em que um agente grava.
 * 2. Busca de novidades: a cada 3s (aba à vista) ou 15s (escondida), pergunta
 *    ao banco o que mudou desde o último `atualizado_em` visto. É o caminho
 *    garantido, caso o tempo real caia em silêncio.
 *
 * Lead apagado só chega pelo tempo real; se ele falhar, a conferência de
 * todo minuto (`onResync`) recarrega a página do servidor.
 */
import { useEffect, useRef } from "react";
import type { Lead } from "@/lib/domain/leads";
import { linhaParaLead } from "@/lib/leads/mapa";
import { clienteDeBusca } from "@/lib/supabase/token";
import { useRealtime, type RealtimeChange } from "@/lib/supabase/use-realtime";

const VISIVEL_MS = 3_000;
const ESCONDIDA_MS = 15_000;
const LIMITE_MS = 8_000;

function comTempo<T>(p: PromiseLike<T>): Promise<T | null> {
  return Promise.race([
    Promise.resolve(p),
    new Promise<null>((r) => setTimeout(() => r(null), LIMITE_MS)),
  ]);
}

function converter(linha: Record<string, unknown>): Lead | null {
  try {
    return linhaParaLead(linha);
  } catch {
    return null;
  }
}

export function useLeadsAoVivo({
  aoMudar,
  aoApagar,
  aoResincronizar,
}: {
  /** lead novo ou alterado */
  aoMudar: (leads: Lead[]) => void;
  aoApagar: (id: string) => void;
  /** pede para recarregar tudo do servidor */
  aoResincronizar: () => void;
}) {
  const mudar = useRef(aoMudar);
  mudar.current = aoMudar;

  useRealtime({
    channel: "leads-ao-vivo",
    onResync: aoResincronizar,
    tables: [
      {
        table: "leads",
        onChange: (p: RealtimeChange) => {
          if (p.eventType === "DELETE") {
            const id = p.old && "id" in p.old ? String(p.old.id) : null;
            if (id) aoApagar(id);
            return;
          }
          const lead = converter(p.new as Record<string, unknown>);
          if (lead) mudar.current([lead]);
        },
      },
    ],
  });

  useEffect(() => {
    let cancelado = false;
    let desde: string | null = null;
    let emAndamento = false;
    // atualizado_em já entregue de cada lead: o filtro é "a partir de", então a
    // última linha volta em toda busca e não deve redesenhar a tela
    const vistos = new Map<string, string>();
    let timer: ReturnType<typeof setTimeout> | null = null;

    async function buscar() {
      if (cancelado || emAndamento) return;
      emAndamento = true;
      try {
        const db = await clienteDeBusca();
        if (!db || cancelado) return;
        if (!desde) {
          // primeira vez: só marca o ponto de partida (a página já veio em dia)
          const r = await comTempo(
            db
              .from("leads")
              .select("atualizado_em")
              .order("atualizado_em", { ascending: false })
              .limit(1)
              .maybeSingle(),
          );
          if (r && !r.error) {
            desde = (r.data?.atualizado_em as string | undefined) ?? new Date(0).toISOString();
          }
          return;
        }
        const r = await comTempo(
          db
            .from("leads")
            .select("*")
            .gte("atualizado_em", desde)
            .order("atualizado_em", { ascending: true })
            .limit(200),
        );
        if (!r || r.error || cancelado) return;
        const linhas = ((r.data ?? []) as Record<string, unknown>[]).filter(
          (l) => vistos.get(String(l.id)) !== String(l.atualizado_em),
        );
        for (const l of linhas) vistos.set(String(l.id), String(l.atualizado_em));
        desde = linhas.reduce<string>(
          (max, l) => (String(l.atualizado_em) > max ? String(l.atualizado_em) : max),
          desde,
        );
        const leads = linhas.map(converter).filter((l): l is Lead => l !== null);
        if (leads.length) mudar.current(leads);
      } catch {
        // sem internet ou erro passageiro: tenta de novo na próxima
      } finally {
        emAndamento = false;
      }
    }

    function agendar() {
      if (cancelado) return;
      const espera = document.visibilityState === "visible" ? VISIVEL_MS : ESCONDIDA_MS;
      timer = setTimeout(async () => {
        await buscar();
        agendar();
      }, espera);
    }

    function agoraMesmo() {
      if (document.visibilityState === "visible") void buscar();
    }

    void buscar();
    agendar();
    document.addEventListener("visibilitychange", agoraMesmo);
    window.addEventListener("online", agoraMesmo);
    window.addEventListener("focus", agoraMesmo);
    return () => {
      cancelado = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", agoraMesmo);
      window.removeEventListener("online", agoraMesmo);
      window.removeEventListener("focus", agoraMesmo);
    };
  }, []);
}
