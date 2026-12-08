/**
 * Autenticação dos agentes de IA: cada agente tem uma chave própria. O banco
 * guarda só o hash SHA-256 (tabela `agentes`), então nem quem lê o banco vê
 * a chave. A chave vem no cabeçalho `Authorization: Bearer ...` ou
 * `x-api-key`, ou em `?chave=` (só para clientes de MCP que não deixam
 * configurar cabeçalho, como o Claude Desktop).
 *
 * Hoje todos os agentes usam a mesma chave ("Agentes MIDIE"). Cada um pode
 * dizer o próprio nome em `?agente=` ou no cabeçalho `x-agente`, e é esse
 * nome que vai para o histórico do lead. Só os nomes de
 * `src/lib/domain/agentes-liberados.ts` passam; os outros recebem 403.
 */
import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { agenteLiberado } from "@/lib/domain/agentes-liberados";
import { lerApelido } from "@/lib/domain/entrada-lead";
import { createAdminClient } from "@/lib/supabase/admin";

export function hashDaChave(chave: string): string {
  return createHash("sha256").update(chave).digest("hex");
}

/** Chave nova: "gdn_" + 40 caracteres aleatórios. */
export function gerarChave(): string {
  return `gdn_${randomBytes(30).toString("base64url")}`;
}

export function chaveDaRequisicao(req: Request): string | null {
  const auth = req.headers.get("authorization");
  if (auth?.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim() || null;
  const x = req.headers.get("x-api-key");
  if (x) return x.trim() || null;
  return new URL(req.url).searchParams.get("chave");
}

export type Agente = { id: string; nome: string };

export type Autenticacao =
  | { ok: true; agente: Agente }
  | { ok: false; status: 401 | 403; erro: string };

/** Agente dono da chave, ou o motivo da recusa (chave inválida ou agente pausado). */
export async function autenticar(req: Request): Promise<Autenticacao> {
  const invalida = { ok: false, status: 401, erro: "Chave de agente ausente ou inválida." } as const;
  const chave = chaveDaRequisicao(req);
  if (!chave) return invalida;
  const apelido = lerApelido(
    req.headers.get("x-agente") ?? new URL(req.url).searchParams.get("agente"),
  );
  const admin = createAdminClient();
  const { data } = await admin
    .from("agentes")
    .select("id, nome")
    .eq("chave_hash", hashDaChave(chave))
    .eq("ativo", true)
    .maybeSingle();
  if (!data) return invalida;
  if (!agenteLiberado(apelido)) {
    return {
      ok: false,
      status: 403,
      erro: `Agente pausado: ${apelido ?? "sem nome"} não está liberado no Garden. Pare de chamar e avise o Nathan.`,
    };
  }
  // não espera: registrar o último uso não pode atrasar a resposta
  void admin.from("agentes").update({ ultimo_uso_em: new Date().toISOString() }).eq("id", data.id);
  return { ok: true, agente: { id: String(data.id), nome: apelido ?? String(data.nome) } };
}
