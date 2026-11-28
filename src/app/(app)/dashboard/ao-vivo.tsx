"use client";

/**
 * Deixa o Dashboard em dia sozinho: quando um lead muda (tempo real do
 * Supabase), pede ao servidor os números de novo. Espera 1s para juntar
 * várias mudanças seguidas (o Frank grava 10 leads em sequência) numa só
 * atualização.
 */
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useRealtime } from "@/lib/supabase/use-realtime";

export function DashboardAoVivo() {
  const router = useRouter();
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);

  function atualizar() {
    if (espera.current) clearTimeout(espera.current);
    espera.current = setTimeout(() => router.refresh(), 1_000);
  }

  useEffect(
    () => () => {
      if (espera.current) clearTimeout(espera.current);
    },
    [],
  );

  useRealtime({
    channel: "dashboard-leads",
    onResync: atualizar,
    tables: [{ table: "leads", onChange: atualizar }],
  });

  return null;
}
