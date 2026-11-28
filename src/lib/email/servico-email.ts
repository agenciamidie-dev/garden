/**
 * E-mail de prospecção: enviar (ou salvar rascunho), aprovar e descartar
 * rascunhos, ler as respostas e ver o status. Usado pela API, pelo MCP e
 * pelas telas; a regra é uma só.
 *
 * Ordem do envio (nada sai sem passar por tudo):
 * 1. confere o lead (tem e-mail, não é "não contatar", não está descartado);
 * 2. reserva a vaga do limite diário no banco, numa operação travada;
 * 3. envia pelo SMTP. Se o SMTP falhar, o e-mail vira "falhou", a vaga volta
 *    e NADA é registrado como enviado;
 * 4. só então marca "enviado", registra `email_enviado` no lead e, se o lead
 *    estava na Lista, move para E-mail 1.
 */
import "server-only";
import { createHash } from "node:crypto";
import type { Agente } from "@/lib/api/agentes";
import type { Resposta } from "@/lib/api/servico-leads";
import { MOTIVO_NAO_CONTATAR } from "@/lib/domain/etapas";
import {
  corpoComRodape,
  destinoDoLead,
  ehAutomatica,
  idsDoCabecalho,
  inicioDoDiaBrasilia,
  ligarRespostaAoLead,
  pediuParaSair,
  restantesHoje,
  semSinais,
  validarMensagem,
} from "@/lib/domain/email";
import { aplicarMudanca } from "@/lib/domain/leads";
import { preencher, toqueDoLead, type Toque } from "@/lib/domain/modelos";
import { linhaParaLead, mudancaParaLinha } from "@/lib/leads/mapa";
import { createAdminClient } from "@/lib/supabase/admin";
import { buscarTodas, emLotes } from "@/lib/supabase/paginar";
import { configEmail, limiteDiario, whatsappComercial, type ConfigEmail } from "./config";
import { escolherModelo } from "./servico-modelos";
import {
  enviarPorSmtp,
  guardarEmEnviados,
  lerCaixaDeEntrada,
  novoMessageId,
  testarConexao,
} from "./conexao";

const ok = (corpo: Record<string, unknown>, status = 200): Resposta => ({ status, corpo });
const erro = (status: number, mensagem: string, extra: Record<string, unknown> = {}): Resposta => ({
  status,
  corpo: { erro: mensagem, ...extra },
});

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Quem responde por mudanças feitas pela leitura da caixa. */
const LEITOR = "Garden (resposta por e-mail)";

async function enviadosHoje(): Promise<number> {
  const sb = createAdminClient();
  const { count } = await sb
    .from("emails")
    .select("id", { count: "exact", head: true })
    .eq("direcao", "enviado")
    .in("status", ["enviando", "enviado"])
    .gte("reservado_em", inicioDoDiaBrasilia());
  return count ?? 0;
}

export async function restantes(): Promise<number> {
  return restantesHoje(await enviadosHoje(), limiteDiario());
}

export async function statusEmail(): Promise<Resposta> {
  const c = configEmail();
  const r = await restantes();
  if (!c.ok) {
    return ok({
      restantes_hoje: r,
      limite_diario: limiteDiario(),
      smtp: "não configurado",
      imap: "não configurado",
      faltam: c.faltam,
    });
  }
  const conexao = await testarConexao(c.config);
  return ok({ restantes_hoje: r, limite_diario: c.config.limiteDiario, ...conexao });
}

type Linha = Record<string, unknown>;

/**
 * Envia um e-mail que já está no banco (rascunho ou falhou). Devolve a
 * resposta para quem chamou; nunca registra enviado se o SMTP falhar.
 */
async function despachar(email: Linha, por: string, c: ConfigEmail): Promise<Resposta> {
  const sb = createAdminClient();
  const id = String(email.id);

  const { data: lead } = await sb
    .from("leads")
    .select("*")
    .eq("id", String(email.lead_id))
    .maybeSingle();
  if (!lead) return erro(404, "Lead não encontrado.", { email_id: id });
  const destino = destinoDoLead(lead);
  if (!destino.ok) {
    await sb.from("emails").update({ erro: destino.erro }).eq("id", id);
    return erro(409, destino.erro, { email_id: id });
  }

  const { data: vaga, error: erroVaga } = await sb.rpc("reservar_envio_email", {
    p_email_id: id,
    p_limite: c.limiteDiario,
    p_inicio_dia: inicioDoDiaBrasilia(),
  });
  if (erroVaga) return erro(409, "Este e-mail não está pronto para envio.", { email_id: id });
  if (vaga === -1) {
    return erro(429, `Limite diário de ${c.limiteDiario} e-mails atingido. Restam 0 hoje.`, {
      email_id: id,
      restantes_hoje: 0,
    });
  }

  const messageId = novoMessageId(c);
  const assunto = String(email.assunto);
  const corpo = String(email.corpo);
  let bruto: Buffer;
  try {
    ({ bruto } = await enviarPorSmtp(c, { para: destino.para, assunto, corpo, messageId }));
  } catch (e) {
    // a vaga volta sozinha: "falhou" não conta no limite
    await sb
      .from("emails")
      .update({ status: "falhou", erro: (e as Error).message.slice(0, 500), reservado_em: null })
      .eq("id", id);
    return erro(502, "O servidor de e-mail recusou o envio. Nada foi registrado como enviado.", {
      email_id: id,
      detalhe: (e as Error).message.slice(0, 300),
    });
  }

  const agora = new Date().toISOString();
  await sb
    .from("emails")
    .update({
      status: "enviado",
      enviado_em: agora,
      message_id: messageId,
      para: destino.para,
      aprovado_por: email.status === "rascunho" && email.criado_por !== por ? por : null,
    })
    .eq("id", id);
  await sb.from("atividades").insert({
    lead_id: lead.id,
    tipo: "email_enviado",
    texto: `Assunto: ${assunto}\n\n${corpo}`,
    por,
    regra: "enviar_email",
  });

  // decisão do Nathan: o e-mail anda o cartão sozinho na cadência. O
  // primeiro tira da Lista para E-mail 1; o segundo leva para E-mail 2.
  const ANTES_DO_EMAIL_2 = ["email_1", "whatsapp_1", "ligacao"];
  const para =
    lead.etapa === "lista"
      ? "email_1"
      : email.toque === "email_2" && ANTES_DO_EMAIL_2.includes(String(lead.etapa))
        ? "email_2"
        : null;
  if (para) {
    const m = aplicarMudanca(linhaParaLead(lead), { para }, por);
    if (m.ok) await sb.from("leads").update(mudancaParaLinha(m.lead, por)).eq("id", lead.id);
  }

  // cópia em Enviados para aparecer no webmail; falha aqui não desfaz o envio
  await guardarEmEnviados(c, bruto).catch(() => undefined);

  return ok({
    enviado: true,
    email_id: id,
    message_id: messageId,
    para: destino.para,
    restantes_hoje: Math.max(0, Number(vaga)),
  });
}

export async function enviarEmail(
  leadId: string,
  entrada: { assunto?: unknown; corpo?: unknown; modo?: unknown; modelo?: unknown },
  agente: Agente,
): Promise<Resposta> {
  if (!UUID.test(leadId)) return erro(404, "Lead não encontrado.");
  const modo = entrada.modo ?? "enviar";
  if (modo !== "enviar" && modo !== "rascunho")
    return erro(400, 'modo precisa ser "enviar" ou "rascunho".');
  const pedidoModelo =
    typeof entrada.modelo === "string" && entrada.modelo.trim() ? entrada.modelo.trim() : null;
  if (!pedidoModelo) {
    const erros = validarMensagem(entrada.assunto, entrada.corpo);
    if (erros.length) return erro(400, "Dados inválidos.", { erros });
  }

  const c = configEmail();
  if (modo === "enviar" && !c.ok) {
    return erro(503, "E-mail não configurado no servidor.", { faltam: c.faltam });
  }

  const sb = createAdminClient();
  const { data: lead } = await sb.from("leads").select("*").eq("id", leadId).maybeSingle();
  if (!lead) return erro(404, "Lead não encontrado.");
  const destino = destinoDoLead(lead);
  if (!destino.ok) return erro(409, destino.erro);

  if (modo === "enviar" && (await restantes()) === 0) {
    return erro(429, `Limite diário de ${limiteDiario()} e-mails atingido. Restam 0 hoje.`, {
      restantes_hoje: 0,
    });
  }

  // Um e-mail por vez: com rascunho esperando aprovação (ou envio em
  // andamento), um segundo agente ou uma segunda rodada não cria outro, senão
  // "Aprovar todos" mandaria dois e-mails para a mesma rede.
  const { data: pendente } = await sb
    .from("emails")
    .select("id, status")
    .eq("lead_id", leadId)
    .eq("direcao", "enviado")
    .in("status", ["rascunho", "enviando"])
    .limit(1)
    .maybeSingle();
  if (pendente) {
    return erro(
      409,
      pendente.status === "rascunho"
        ? "Este lead já tem um e-mail esperando aprovação. Aprove ou descarte antes de criar outro."
        : "Já há um e-mail sendo enviado para este lead.",
      { email_id: pendente.id },
    );
  }

  // Toque da cadência: o primeiro e-mail ao lead é o E-mail 1; os outros, o E-mail 2.
  const { count: jaEnviados } = await sb
    .from("emails")
    .select("id", { count: "exact", head: true })
    .eq("lead_id", leadId)
    .eq("direcao", "enviado")
    .in("status", ["enviando", "enviado"]);
  let toque: Toque = toqueDoLead(jaEnviados ?? 0);

  // Com modelo, o texto vem dele (preenchido com os dados do lead), a não
  // ser que o agente mande assunto e corpo próprios: aí o texto é dele, mas
  // o envio continua contando para o modelo nas estatísticas.
  let assunto = String(entrada.assunto ?? "");
  let corpo = String(entrada.corpo ?? "");
  let modeloId: string | null = null;
  let modeloNome: string | null = null;
  if (pedidoModelo) {
    const dados = {
      decisor: lead.decisor,
      rede: lead.rede,
      segmento: lead.segmento,
      cidade: lead.cidade,
      uf: lead.uf,
      unidades: lead.unidades,
      whatsappComercial: whatsappComercial(),
    };
    const m = await escolherModelo(pedidoModelo, toque, dados);
    if (!m.ok) return erro(409, m.erro);
    modeloId = m.modelo.id;
    modeloNome = m.modelo.nome;
    toque = m.modelo.toque;
    if (!assunto.trim()) assunto = preencher(m.modelo.assunto, dados);
    if (!corpo.trim()) corpo = preencher(m.modelo.corpo, dados);
    const erros = validarMensagem(assunto, corpo);
    if (erros.length) return erro(400, "Dados inválidos.", { erros });
  }

  const { data: email, error } = await sb
    .from("emails")
    .insert({
      lead_id: leadId,
      direcao: "enviado",
      status: "rascunho",
      assunto: assunto.trim(),
      corpo: corpoComRodape(corpo),
      para: destino.para,
      criado_por: agente.nome,
      modelo_id: modeloId,
      toque,
    })
    .select("*")
    .single();
  if (error || !email) return erro(500, "Não foi possível salvar o e-mail.");

  if (modo === "rascunho") {
    return ok(
      { rascunho: true, email_id: email.id, para: destino.para, toque, modelo: modeloNome },
      201,
    );
  }

  const r = await despachar(email, agente.nome, (c as { ok: true; config: ConfigEmail }).config);
  if (r.status < 400) r.corpo = { ...r.corpo, toque, modelo: modeloNome };
  // envio direto recusado pelo limite: não fica rascunho esquecido na fila
  if (r.status === 429) await sb.from("emails").delete().eq("id", email.id);
  return r;
}

export async function aprovarRascunhos(ids: unknown, quem: string): Promise<Resposta> {
  const c = configEmail();
  if (!c.ok) return erro(503, "E-mail não configurado no servidor.", { faltam: c.faltam });
  const sb = createAdminClient();

  let q = sb.from("emails").select("*").eq("status", "rascunho").order("criado_em");
  if (ids !== "todos") {
    const lista = Array.isArray(ids)
      ? ids.filter((x): x is string => typeof x === "string" && UUID.test(x))
      : [];
    if (!lista.length) return erro(400, 'Envie ids (lista) ou "todos".');
    q = q.in("id", lista);
  }
  const { data: rascunhos } = await q.limit(200);

  const resultados: Record<string, unknown>[] = [];
  for (const r of rascunhos ?? []) {
    const res = await despachar(r, quem, c.config);
    resultados.push({ email_id: r.id, status: res.status, ...res.corpo });
    // limite acabou: os outros continuam como rascunho para amanhã
    if (res.status === 429) break;
  }
  const enviados = resultados.filter((r) => r.enviado === true).length;
  return ok({
    enviados,
    pendentes: (rascunhos?.length ?? 0) - enviados,
    restantes_hoje: await restantes(),
    resultados,
  });
}

export async function descartarRascunho(id: string): Promise<Resposta> {
  if (!UUID.test(id)) return erro(404, "Rascunho não encontrado.");
  const sb = createAdminClient();
  const { data } = await sb
    .from("emails")
    .update({ status: "descartado" })
    .eq("id", id)
    .eq("status", "rascunho")
    .select("id")
    .maybeSingle();
  if (!data)
    return erro(404, "Rascunho não encontrado (talvez já tenha sido enviado ou descartado).");
  return ok({ descartado: true, email_id: id });
}

/** Message-ID de quem não manda um: estável, para não duplicar na próxima leitura. */
function idSubstituto(de: string, data: string | null, assunto: string): string {
  return `sem-id-${createHash("sha256").update(`${de}|${data}|${assunto}`).digest("hex").slice(0, 32)}`;
}

export async function lerRespostas(desde: unknown): Promise<Resposta> {
  const c = configEmail();
  if (!c.ok) return erro(503, "E-mail não configurado no servidor.", { faltam: c.faltam });
  let inicio = new Date(Date.now() - 7 * 86_400_000);
  if (typeof desde === "string" && desde) {
    const d = new Date(desde);
    if (Number.isNaN(d.getTime()))
      return erro(400, "desde precisa ser uma data (ex.: 2026-11-28).");
    inicio = d;
  }

  let mensagens;
  try {
    mensagens = await lerCaixaDeEntrada(c.config, inicio);
  } catch (e) {
    return erro(502, "Não foi possível ler a caixa de entrada.", {
      detalhe: (e as Error).message.slice(0, 300),
    });
  }
  const proprio = c.config.usuario.toLowerCase();
  mensagens = mensagens
    .filter((m) => m.de && m.de !== proprio)
    .map((m) => ({
      ...m,
      messageId: m.messageId ? semSinais(m.messageId) : idSubstituto(m.de, m.data, m.assunto),
    }));

  const sb = createAdminClient();

  // já guardadas: ler de novo não duplica
  const jaTem = new Set(
    await emLotes(
      mensagens.map((m) => m.messageId),
      async (lote) =>
        ((await sb.from("emails").select("message_id").in("message_id", lote)).data ?? []).map(
          (r) => String(r.message_id),
        ),
    ),
  );
  const novas = mensagens.filter((m) => !jaTem.has(m.messageId));

  // e-mails nossos citados nas respostas, para ligar pelo Message-ID
  const citados = [
    ...new Set(
      novas.flatMap((m) => [...idsDoCabecalho(m.inReplyTo), ...idsDoCabecalho(m.referencias)]),
    ),
  ];
  const leadPorMessageId = new Map<string, string>();
  // Message-ID nosso para o id do e-mail enviado: diz qual e-mail (e qual
  // modelo) a resposta respondeu, para as estatísticas dos modelos
  const emailPorMessageId = new Map<string, string>();
  for (const r of await emLotes(
    citados,
    async (lote) =>
      (
        await sb
          .from("emails")
          .select("id, message_id, lead_id")
          .eq("direcao", "enviado")
          .in("message_id", lote)
      ).data ?? [],
  )) {
    if (r.lead_id) leadPorMessageId.set(String(r.message_id), String(r.lead_id));
    emailPorMessageId.set(String(r.message_id), String(r.id));
  }

  const leadsPorEmail = new Map<string, string[]>();
  const comEmail = await buscarTodas<{ id: string; email_expansao: string }>((de, ate) =>
    sb
      .from("leads")
      .select("id, email_expansao")
      .not("email_expansao", "is", null)
      .order("id")
      .range(de, ate),
  );
  for (const l of comEmail) {
    const k = l.email_expansao.trim().toLowerCase();
    leadsPorEmail.set(k, [...(leadsPorEmail.get(k) ?? []), l.id]);
  }

  const registradas: Record<string, unknown>[] = [];
  let ignoradas = 0;
  for (const m of novas) {
    const ligacao = ligarRespostaAoLead(m, leadPorMessageId, leadsPorEmail);
    // A caixa contato@ recebe de tudo (newsletter, aviso do Titan, clientes).
    // Só entra no Garden o que é resposta de um lead: o resto fica só no Titan.
    if (!ligacao) {
      ignoradas++;
      continue;
    }
    const automatica = ehAutomatica({
      autoSubmitted: m.autoSubmitted,
      precedence: m.precedence,
      assunto: m.assunto,
    });
    const saida = !automatica && pediuParaSair(m.assunto, m.texto);

    // e-mail respondido: o citado no cabeçalho; ligado só pelo remetente,
    // vale o último e-mail enviado a esse lead
    let respondeA =
      [...idsDoCabecalho(m.inReplyTo), ...idsDoCabecalho(m.referencias).reverse()]
        .map((id) => emailPorMessageId.get(semSinais(id)))
        .find(Boolean) ?? null;
    if (!respondeA) {
      const { data: ultimo } = await sb
        .from("emails")
        .select("id")
        .eq("lead_id", ligacao.leadId)
        .eq("direcao", "enviado")
        .eq("status", "enviado")
        .order("enviado_em", { ascending: false })
        .limit(1)
        .maybeSingle();
      respondeA = ultimo ? String(ultimo.id) : null;
    }

    const { data: linha, error } = await sb
      .from("emails")
      .insert({
        lead_id: ligacao.leadId,
        direcao: "recebido",
        status: "recebido",
        assunto: m.assunto.slice(0, 500),
        corpo: m.texto,
        de: m.de,
        para: proprio,
        message_id: m.messageId,
        in_reply_to: m.inReplyTo,
        referencias: m.referencias,
        recebido_em: m.data,
        pediu_saida: saida,
        responde_a: respondeA,
      })
      .select("id")
      .single();
    // 23505: outra leitura guardou a mesma mensagem agora há pouco
    if (error || !linha) continue;

    let rede: string | null = null;
    {
      await sb.from("atividades").insert({
        lead_id: ligacao.leadId,
        tipo: "email_recebido",
        texto: `Assunto: ${m.assunto}\n\n${m.texto}`.slice(0, 5000),
        por: m.de,
        regra: `ler_respostas (${ligacao.por})`,
      });
      const { data: lead } = await sb
        .from("leads")
        .select("*")
        .eq("id", ligacao.leadId)
        .maybeSingle();
      rede = lead ? String(lead.rede) : null;
      if (lead && saida) await marcarSaida(lead);
    }

    registradas.push({
      email_id: linha.id,
      lead_id: ligacao.leadId,
      rede,
      ligado_por: ligacao.por,
      automatica,
      de: m.de,
      assunto: m.assunto,
      texto: m.texto.slice(0, 1000),
      recebido_em: m.data,
      pediu_saida: saida,
    });
  }

  return ok({
    novas: registradas.length,
    ignoradas_sem_lead: ignoradas,
    respostas: registradas,
  });
}

/** Pediu para sair: não contatar, Descartado com o motivo e nenhum rascunho pendente. */
async function marcarSaida(lead: Linha) {
  const sb = createAdminClient();
  if (lead.etapa !== "descartado") {
    const m = aplicarMudanca(
      linhaParaLead(lead),
      { para: "descartado", motivoDescarte: MOTIVO_NAO_CONTATAR },
      LEITOR,
    );
    if (m.ok)
      await sb.from("leads").update(mudancaParaLinha(m.lead, LEITOR)).eq("id", String(lead.id));
  } else if (!lead.nao_contatar) {
    await sb
      .from("leads")
      .update({ nao_contatar: true, nao_contatar_em: new Date().toISOString() })
      .eq("id", String(lead.id));
  }
  await sb
    .from("emails")
    .update({ status: "descartado", erro: "Lead pediu para sair." })
    .eq("lead_id", String(lead.id))
    .eq("status", "rascunho");
}

/** E-mails de um lead, do mais novo para o mais antigo (ficha do lead). */
export async function emailsDoLead(leadId: string) {
  if (!UUID.test(leadId)) return [];
  const sb = createAdminClient();
  const { data } = await sb
    .from("emails")
    .select(
      "id, direcao, status, assunto, corpo, de, para, criado_por, aprovado_por, erro, criado_em, enviado_em, recebido_em, pediu_saida",
    )
    .eq("lead_id", leadId)
    .neq("status", "descartado")
    .order("criado_em", { ascending: false })
    .limit(100);
  return data ?? [];
}
