/**
 * Servidor MCP do Garden (transporte HTTP, sem estado). Os agentes ligam
 * em https://garden.agenciamidie.com/api/mcp com a chave deles e usam as
 * ferramentas direto da conversa. Cada ferramenta chama o mesmo serviço da
 * API REST (src/lib/api/servico-leads.ts), então as regras são as mesmas.
 *
 * Implementado à mão (JSON-RPC 2.0) porque só precisamos de initialize,
 * tools/list e tools/call; responde em JSON, que o transporte permite.
 */
import { NextResponse } from "next/server";
import { autenticar, type Agente } from "@/lib/api/agentes";
import {
  atualizarLead,
  buscarLeads,
  criarLead,
  leadExiste,
  registrarAtividade,
  type Resposta,
} from "@/lib/api/servico-leads";
import type { CAMPOS_LEAD } from "@/lib/domain/entrada-lead";
import { TIPOS_ATIVIDADE } from "@/lib/domain/entrada-lead";
import { ETAPAS, MOTIVOS_DESCARTE } from "@/lib/domain/etapas";
import {
  aprovarRascunhos,
  enviarEmail,
  lerRespostas,
  statusEmail,
} from "@/lib/email/servico-email";
import {
  atualizarModelo,
  criarModelo,
  estatisticasModelos,
  listarModelos,
} from "@/lib/email/servico-modelos";
import { VARIAVEIS } from "@/lib/domain/modelos";

// SMTP e IMAP podem levar alguns segundos
export const maxDuration = 60;

const VERSOES = ["2025-06-18", "2025-03-26", "2024-11-05"];

const ETAPAS_CHAVES = ETAPAS.map((e) => e.chave);

const PROPRIEDADES_LEAD = {
  rede: { type: "string", description: "Nome da franqueadora (obrigatório ao criar)" },
  segmento: { type: "string" },
  cidade: { type: "string", description: "Cidade da sede" },
  uf: { type: "string", description: "UF da sede, 2 letras" },
  unidades: { type: "integer", description: "Número de unidades" },
  investimento_franqueado: {
    type: "string",
    description: "Investimento do franqueado (texto livre)",
  },
  anuncia_franquia: { type: "boolean", description: "Anuncia franquia na Meta?" },
  link_anuncio: { type: "string", description: "Link na Biblioteca de Anúncios da Meta" },
  site: { type: "string" },
  pagina_franquia: { type: "string", description: "Página de seja franqueado" },
  whatsapp: { type: "string", description: "WhatsApp ou telefone" },
  email_expansao: { type: "string" },
  decisor: { type: "string", description: "Nome do decisor" },
  cargo: { type: "string", description: "Cargo do decisor" },
  nota: { type: "integer", minimum: 0, maximum: 100, description: "Nota de encaixe" },
  motivo_nota: { type: "string", description: "Motivo da nota, curto" },
  fonte: { type: "string", description: "De onde veio o lead" },
  funil: { type: "string", description: "Funil (padrão: prospeccao)" },
  proximo_passo: { type: "string" },
  proximo_passo_em: { type: "string", description: "Data ISO, ex.: 2026-12-01T10:00:00-03:00" },
} satisfies Record<(typeof CAMPOS_LEAD)[number], unknown>;

const FERRAMENTAS = [
  {
    name: "criar_lead",
    description:
      "Cria um lead (franqueadora) na etapa Lista. Se já existir lead com o mesmo domínio do site ou o mesmo nome de rede, NÃO cria outro: devolve o existente com duplicado: true.",
    inputSchema: { type: "object", properties: PROPRIEDADES_LEAD, required: ["rede"] },
  },
  {
    name: "buscar_leads",
    description: "Lista leads por etapa e funil, do mais antigo na etapa para o mais novo.",
    inputSchema: {
      type: "object",
      properties: {
        etapa: { type: "string", enum: ETAPAS_CHAVES },
        funil: { type: "string" },
        limite: { type: "integer", minimum: 1, maximum: 200, description: "Padrão 50" },
      },
    },
  },
  {
    name: "lead_existe",
    description:
      "Confere se já existe lead com este site ou nome de rede. Use antes de pesquisar a fundo uma rede.",
    inputSchema: {
      type: "object",
      properties: { site: { type: "string" }, nome: { type: "string" } },
    },
  },
  {
    name: "atualizar_lead",
    description: "Atualiza campos de um lead (não muda a etapa; para isso use mover_etapa).",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", description: "id do lead" }, ...PROPRIEDADES_LEAD },
      required: ["id"],
    },
  },
  {
    name: "mover_etapa",
    description:
      "Muda a etapa de um lead. Fica registrado no histórico com o nome do agente. Descartado exige motivo_descarte. Lead 'não contatar' não volta para a Lista nem para a cadência.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        etapa: { type: "string", enum: ETAPAS_CHAVES },
        motivo_descarte: { type: "string", enum: [...MOTIVOS_DESCARTE] },
        motivo_texto: { type: "string", description: "Obrigatório quando motivo_descarte é Outro" },
      },
      required: ["id", "etapa"],
    },
  },
  {
    name: "registrar_atividade",
    description: "Registra uma atividade no histórico do lead.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "id do lead" },
        tipo: { type: "string", enum: [...TIPOS_ATIVIDADE] },
        texto: { type: "string" },
      },
      required: ["id", "tipo"],
    },
  },
  {
    name: "marcar_como_lead",
    description:
      'A rede respondeu com interesse: tira do Outbound e coloca no quadro Comercial, em Novo lead (passa a contar como lead). Use depois de ler_respostas, quando a resposta for positiva. Para resposta sem interesse, use mover_etapa com etapa descartado e motivo_descarte "Respondeu sem interesse"; para pedido de saída o Garden já cuida sozinho.',
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "id do lead" },
        observacao: {
          type: "string",
          description: "Resumo curto do interesse (vai para o histórico)",
        },
      },
      required: ["id"],
    },
  },
  {
    name: "enviar_email",
    description:
      'Envia um e-mail em texto simples para o e-mail de expansão do lead, pela caixa contato@agenciamidie.com. Recusa lead sem e-mail, "não contatar" ou descartado, e recusa quando o limite diário acabou. O rodapé "responda SAIR" é colocado sozinho. modo "rascunho" não envia: guarda para o Nathan aprovar. Se o lead estava na Lista, vai para E-mail 1; o segundo e-mail leva para E-mail 2. Use modelo "rotacao" para o Garden escolher o modelo do toque (Configurações, E-mails) e preencher com os dados do lead; assunto e corpo ficam opcionais.',
    inputSchema: {
      type: "object",
      properties: {
        lead_id: { type: "string" },
        assunto: { type: "string" },
        corpo: { type: "string", description: "Texto simples, sem HTML" },
        modo: { type: "string", enum: ["enviar", "rascunho"], description: "Padrão: enviar" },
        modelo: {
          type: "string",
          description:
            '"rotacao" (o modelo ativo menos usado do toque) ou o id de um modelo. Com modelo, assunto e corpo são opcionais: se vierem, substituem o texto do modelo, mas o envio conta para ele.',
        },
      },
      required: ["lead_id"],
    },
  },
  {
    name: "aprovar_rascunhos",
    description:
      'Envia rascunhos de e-mail, com as mesmas checagens e o limite diário. ids: lista de ids ou "todos".',
    inputSchema: {
      type: "object",
      properties: {
        ids: {
          oneOf: [
            { type: "array", items: { type: "string" } },
            { type: "string", enum: ["todos"] },
          ],
        },
      },
      required: ["ids"],
    },
  },
  {
    name: "ler_respostas",
    description:
      "Lê a caixa de entrada e liga cada resposta ao lead (pelo e-mail original ou pelo remetente). Registra email_recebido no lead e devolve só as respostas novas. Quem pedir para sair vira não contatar e vai para Descartado sozinho. Para resposta positiva, chame marcar_como_lead.",
    inputSchema: {
      type: "object",
      properties: {
        desde: { type: "string", description: "Data, ex.: 2026-11-28. Padrão: últimos 7 dias" },
      },
    },
  },
  {
    name: "listar_modelos",
    description:
      "Lista os modelos de e-mail (até 3 ativos por toque: email_1 e email_2) com assunto, corpo e se estão ativos.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "criar_modelo",
    description:
      "Cria um modelo de e-mail para a rotação. Variáveis: {{decisor}}, {{primeiro_nome}}, {{rede}}, {{segmento}}, {{cidade}}, {{uf}}, {{unidades}}. Máximo de 3 ativos por toque: para criar um quarto, desative outro antes (ou crie com ativo false).",
    inputSchema: {
      type: "object",
      properties: {
        nome: { type: "string", description: "Nome curto para comparar nas estatísticas" },
        toque: { type: "string", enum: ["email_1", "email_2"] },
        assunto: { type: "string" },
        corpo: { type: "string", description: "Texto simples. O rodapé SAIR é colocado sozinho" },
        ativo: { type: "boolean", description: "Padrão: true" },
      },
      required: ["nome", "toque", "assunto", "corpo"],
    },
  },
  {
    name: "atualizar_modelo",
    description:
      "Edita um modelo de e-mail, inclusive ativar (ativo true) e desativar (ativo false).",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string" },
        nome: { type: "string" },
        toque: { type: "string", enum: ["email_1", "email_2"] },
        assunto: { type: "string" },
        corpo: { type: "string" },
        ativo: { type: "boolean" },
      },
      required: ["id"],
    },
  },
  {
    name: "estatisticas_modelos",
    description:
      "Números de cada modelo de e-mail: enviados, respondidos, taxa de resposta (%), quantos viraram lead e quantos pediram para sair. Use para descobrir qual modelo funciona melhor.",
    inputSchema: {
      type: "object",
      properties: {
        desde: { type: "string", description: "Data de envio inicial, ex.: 2026-11-01" },
      },
    },
  },
  {
    name: "status_email",
    description:
      "Quantos e-mails ainda podem ser enviados hoje e se a conexão SMTP e IMAP está funcionando.",
    inputSchema: { type: "object", properties: {} },
  },
];

type Args = Record<string, unknown>;

async function chamar(nome: string, a: Args, agente: Agente): Promise<Resposta | null> {
  const { id, ...resto } = a;
  const idTexto = typeof id === "string" ? id : "";
  switch (nome) {
    case "criar_lead":
      return criarLead(a, agente);
    case "buscar_leads":
      return buscarLeads(a);
    case "lead_existe":
      return leadExiste(a.site, a.nome);
    case "atualizar_lead":
      return atualizarLead(idTexto, resto, agente);
    case "mover_etapa":
      return atualizarLead(idTexto, resto, agente);
    case "registrar_atividade":
      return registrarAtividade(idTexto, resto, agente);
    case "marcar_como_lead": {
      const r = await atualizarLead(idTexto, { etapa: "novo_lead" }, agente);
      if (r.status < 400 && typeof a.observacao === "string" && a.observacao.trim()) {
        await registrarAtividade(
          idTexto,
          { tipo: "nota", texto: `Interesse: ${a.observacao.trim()}` },
          agente,
        );
      }
      return r;
    }
    case "enviar_email":
      return enviarEmail(String(a.lead_id ?? ""), a, agente);
    case "aprovar_rascunhos":
      return aprovarRascunhos(a.ids, agente.nome);
    case "ler_respostas":
      return lerRespostas(a.desde);
    case "listar_modelos":
      return { status: 200, corpo: { modelos: await listarModelos(), variaveis: VARIAVEIS } };
    case "criar_modelo":
      return criarModelo(a, agente.nome);
    case "atualizar_modelo":
      return atualizarModelo(idTexto, resto);
    case "estatisticas_modelos":
      return estatisticasModelos(a.desde);
    case "status_email":
      return statusEmail();
    default:
      return null;
  }
}

type Pedido = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Args };

async function atender(p: Pedido, agente: Agente) {
  const resposta = (result: unknown) => ({ jsonrpc: "2.0", id: p.id ?? null, result });
  const falha = (code: number, message: string) => ({
    jsonrpc: "2.0",
    id: p.id ?? null,
    error: { code, message },
  });

  switch (p.method) {
    case "initialize": {
      const pedida = String(p.params?.protocolVersion ?? "");
      return resposta({
        protocolVersion: VERSOES.includes(pedida) ? pedida : VERSOES[0],
        capabilities: { tools: {} },
        serverInfo: { name: "garden", version: "1.0.0" },
        instructions:
          "Garden é o CRM de prospecção da MIDIE. Use lead_existe antes de pesquisar uma rede e criar_lead para gravar. Campos em snake_case.",
      });
    }
    case "ping":
      return resposta({});
    case "tools/list":
      return resposta({ tools: FERRAMENTAS });
    case "tools/call": {
      const nome = String(p.params?.name ?? "");
      const args = (p.params?.arguments ?? {}) as Args;
      const r = await chamar(nome, args, agente);
      if (!r) return falha(-32602, `Ferramenta desconhecida: ${nome}`);
      return resposta({
        content: [{ type: "text", text: JSON.stringify(r.corpo) }],
        isError: r.status >= 400,
      });
    }
    default:
      if (p.method?.startsWith("notifications/")) return null;
      return falha(-32601, `Método não suportado: ${p.method}`);
  }
}

export async function POST(req: Request) {
  const agente = await autenticar(req);
  if (!agente) {
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32001, message: "Chave de agente ausente ou inválida." },
      },
      { status: 401 },
    );
  }
  let corpo: unknown;
  try {
    corpo = await req.json();
  } catch {
    return NextResponse.json(
      { jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON inválido." } },
      { status: 400 },
    );
  }
  const lote = Array.isArray(corpo);
  const pedidos = (lote ? corpo : [corpo]) as Pedido[];
  const respostas = (await Promise.all(pedidos.map((p) => atender(p, agente)))).filter(Boolean);
  // só notificações: o transporte pede 202 sem corpo
  if (respostas.length === 0) return new NextResponse(null, { status: 202 });
  return NextResponse.json(lote ? respostas : respostas[0]);
}

// Sem fluxo de eventos do servidor: este MCP só responde a pedidos.
export function GET() {
  return new NextResponse(null, { status: 405, headers: { Allow: "POST" } });
}
