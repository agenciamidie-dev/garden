/**
 * Modelos de e-mail em rotação: listar, criar, editar (inclusive ativar e
 * desativar), escolher o modelo do próximo envio e calcular as estatísticas
 * de cada um. Usado pela API, pelo MCP e pela tela Configurações.
 * O limite de 3 ativos por toque é conferido também no banco (gatilho).
 */
import "server-only";
import type { Resposta } from "@/lib/api/servico-leads";
import { ETAPAS_DE_LEAD } from "@/lib/domain/dashboard";
import {
  dadosQueFaltam,
  estatisticasDosModelos,
  MAX_ATIVOS_POR_TOQUE,
  proximoDaRotacao,
  TOQUES,
  validarModelo,
  type DadosDoLead,
  type EntradaModelo,
  type Toque,
} from "@/lib/domain/modelos";
import { createAdminClient } from "@/lib/supabase/admin";
import { buscarTodas } from "@/lib/supabase/paginar";

const ok = (corpo: Record<string, unknown>, status = 200): Resposta => ({ status, corpo });
const erro = (status: number, mensagem: string, extra: Record<string, unknown> = {}): Resposta => ({
  status,
  corpo: { erro: mensagem, ...extra },
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type Modelo = {
  id: string;
  nome: string;
  toque: Toque;
  assunto: string;
  corpo: string;
  ativo: boolean;
  criado_por: string;
  criado_em: string;
  atualizado_em: string;
};

/** Erro do gatilho de limite vira mensagem para quem chamou. */
function erroDoBanco(e: { code?: string; message?: string }): Resposta {
  if (e.code === "P0001") return erro(409, e.message ?? "Limite de modelos ativos atingido.");
  return erro(500, "Não foi possível salvar o modelo.");
}

export async function listarModelos(): Promise<Modelo[]> {
  const sb = createAdminClient();
  const { data } = await sb.from("modelos_email").select("*").order("toque").order("criado_em");
  return (data ?? []) as Modelo[];
}

export async function criarModelo(
  entrada: EntradaModelo & { ativo?: unknown },
  por: string,
): Promise<Resposta> {
  const erros = validarModelo(entrada, true);
  if (erros.length) return erro(400, "Dados inválidos.", { erros });
  const sb = createAdminClient();
  const { data, error } = await sb
    .from("modelos_email")
    .insert({
      nome: String(entrada.nome).trim(),
      toque: entrada.toque,
      assunto: String(entrada.assunto).trim(),
      corpo: String(entrada.corpo).replace(/\r\n/g, "\n").trim(),
      ativo: entrada.ativo === false ? false : true,
      criado_por: por,
    })
    .select("*")
    .single();
  if (error || !data) return erroDoBanco(error ?? {});
  return ok({ modelo: data }, 201);
}

export async function atualizarModelo(
  id: string,
  entrada: EntradaModelo & { ativo?: unknown },
): Promise<Resposta> {
  if (!UUID.test(id)) return erro(404, "Modelo não encontrado.");
  const erros = validarModelo(entrada, false);
  if (entrada.ativo !== undefined && typeof entrada.ativo !== "boolean") {
    erros.push("ativo precisa ser true ou false.");
  }
  if (erros.length) return erro(400, "Dados inválidos.", { erros });
  const mudancas: Record<string, unknown> = {};
  if (entrada.nome !== undefined) mudancas.nome = String(entrada.nome).trim();
  if (entrada.toque !== undefined) mudancas.toque = entrada.toque;
  if (entrada.assunto !== undefined) mudancas.assunto = String(entrada.assunto).trim();
  if (entrada.corpo !== undefined)
    mudancas.corpo = String(entrada.corpo).replace(/\r\n/g, "\n").trim();
  if (entrada.ativo !== undefined) mudancas.ativo = entrada.ativo;
  if (!Object.keys(mudancas).length) return erro(400, "Nada para mudar.");

  const sb = createAdminClient();
  const { data, error } = await sb
    .from("modelos_email")
    .update(mudancas)
    .eq("id", id)
    .select("*")
    .maybeSingle();
  if (error) return erroDoBanco(error);
  if (!data) return erro(404, "Modelo não encontrado.");
  return ok({ modelo: data });
}

/** Quantos e-mails cada modelo já enviou (para a rotação ser justa). */
async function enviadosPorModelo(): Promise<Map<string, number>> {
  const sb = createAdminClient();
  const linhas = await buscarTodas<{ modelo_id: string }>((de, ate) =>
    sb
      .from("emails")
      .select("modelo_id")
      .eq("direcao", "enviado")
      .in("status", ["enviando", "enviado", "rascunho"])
      .not("modelo_id", "is", null)
      .order("id")
      .range(de, ate),
  );
  const m = new Map<string, number>();
  for (const l of linhas) m.set(l.modelo_id, (m.get(l.modelo_id) ?? 0) + 1);
  return m;
}

/**
 * Modelo para o envio: um id específico, ou "rotacao" (o ativo menos usado
 * do toque). A rotação pula modelo que usa um dado que o lead não tem
 * (unidades, segmento...), para nenhum e-mail sair com frase quebrada.
 */
export async function escolherModelo(
  pedido: string,
  toque: Toque,
  dados: DadosDoLead,
): Promise<{ ok: true; modelo: Modelo } | { ok: false; erro: string }> {
  const modelos = await listarModelos();
  const faltam = (m: Modelo) => dadosQueFaltam([m.assunto, m.corpo], dados);
  if (pedido !== "rotacao") {
    const m = modelos.find((x) => x.id === pedido);
    if (!m) return { ok: false, erro: "Modelo não encontrado." };
    if (!m.ativo) return { ok: false, erro: `O modelo "${m.nome}" está desativado.` };
    const f = faltam(m);
    if (f.length) {
      return {
        ok: false,
        erro: `O modelo "${m.nome}" usa dados que este lead não tem: ${f.join(", ")}.`,
      };
    }
    return { ok: true, modelo: m };
  }
  const nomeToque = toque === "email_1" ? "E-mail 1" : "E-mail 2";
  const ativos = modelos.filter((m) => m.ativo && m.toque === toque);
  if (!ativos.length) {
    return {
      ok: false,
      erro: `Não há modelo ativo para o ${nomeToque}. Crie um em Configurações, E-mails.`,
    };
  }
  const servem = ativos.filter((m) => faltam(m).length === 0);
  if (!servem.length) {
    const tudo = [...new Set(ativos.flatMap(faltam))];
    return {
      ok: false,
      erro: `Nenhum modelo ativo do ${nomeToque} serve para este lead: faltam ${tudo.join(", ")}. Complete a ficha do lead ou crie um modelo sem esses dados.`,
    };
  }
  const usos = await enviadosPorModelo();
  const id = proximoDaRotacao(
    servem.map((m) => ({ id: m.id, criadoEm: m.criado_em, enviados: usos.get(m.id) ?? 0 })),
  );
  return { ok: true, modelo: servem.find((m) => m.id === id)! };
}

/**
 * Números de cada modelo, para o agente analista e para a tela. `desde`
 * filtra pela data de envio (padrão: desde sempre).
 */
export async function estatisticasModelos(desde?: unknown): Promise<Resposta> {
  let inicio: string | null = null;
  if (typeof desde === "string" && desde) {
    const d = new Date(desde);
    if (Number.isNaN(d.getTime()))
      return erro(400, "desde precisa ser uma data (ex.: 2026-11-01).");
    inicio = d.toISOString();
  }
  const sb = createAdminClient();
  const modelos = await listarModelos();
  const envios = await buscarTodas<{
    id: string;
    modelo_id: string | null;
    lead_id: string | null;
  }>((de, ate) => {
    let q = sb
      .from("emails")
      .select("id, modelo_id, lead_id")
      .eq("direcao", "enviado")
      .eq("status", "enviado")
      .not("modelo_id", "is", null);
    if (inicio) q = q.gte("enviado_em", inicio);
    return q.order("id").range(de, ate);
  });
  const respostas = await buscarTodas<{ responde_a: string | null; pediu_saida: boolean }>(
    (de, ate) =>
      sb
        .from("emails")
        .select("responde_a, pediu_saida")
        .eq("direcao", "recebido")
        .not("responde_a", "is", null)
        .order("id")
        .range(de, ate),
  );
  const noComercial = new Set(
    (
      await buscarTodas<{ id: string }>((de, ate) =>
        sb
          .from("leads")
          .select("id")
          .in("etapa", [...ETAPAS_DE_LEAD])
          .order("id")
          .range(de, ate),
      )
    ).map((l) => l.id),
  );

  const numeros = estatisticasDosModelos(
    modelos.map((m) => m.id),
    envios.map((e) => ({ id: e.id, modeloId: e.modelo_id, leadId: e.lead_id })),
    respostas.map((r) => ({ respondeA: r.responde_a, pediuSaida: r.pediu_saida })),
    noComercial,
  );
  const porId = new Map(numeros.map((n) => [n.modeloId, n]));
  return ok({
    desde: inicio,
    modelos: modelos.map((m) => {
      const n = porId.get(m.id)!;
      return {
        id: m.id,
        nome: m.nome,
        toque: m.toque,
        ativo: m.ativo,
        enviados: n.enviados,
        respondidos: n.respondidos,
        taxa_resposta_pct: n.taxaResposta,
        viraram_lead: n.viraramLead,
        pediram_saida: n.pediramSaida,
      };
    }),
    observacao:
      "Taxa de resposta = e-mails do modelo que receberam resposta sobre e-mails enviados. Compare modelos do mesmo toque e só tire conclusão com dezenas de envios em cada um.",
  });
}

export const LIMITE_ATIVOS = MAX_ATIVOS_POR_TOQUE;
export { TOQUES };
