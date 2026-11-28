/**
 * Autenticação dos agentes de IA: cada agente tem uma chave própria. O banco
 * guarda só o hash SHA-256 (tabela `agentes`), então nem quem lê o banco vê
 * a chave. A chave vem no cabeçalho `Authorization: Bearer ...` ou
 * `x-api-key`, ou em `?chave=` (só para clientes de MCP que não deixam
 * configurar cabeçalho, como o Claude Desktop).
 *
 * Hoje todos os agentes usam a mesma chave ("Agentes MIDIE"). Cada um pode
 * dizer o próprio nome em `?agente=` ou no cabeçalho `x-agente`, e é esse
 * nome que vai para o histórico do lead.
 */
import "server-only";
import { createHash, randomBytes } from "node:crypto";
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

/** Agente dono da chave, ou null se a chave não existe ou foi desligada. */
export async function autenticar(req: Request): Promise<Agente | null> {
  const chave = chaveDaRequisicao(req);
  if (!chave) return null;
  const admin = createAdminClient();
  const { data } = await admin
    .from("agentes")
    .select("id, nome")
    .eq("chave_hash", hashDaChave(chave))
    .eq("ativo", true)
    .maybeSingle();
  if (!data) return null;
  // não espera: registrar o último uso não pode atrasar a resposta
  void admin.from("agentes").update({ ultimo_uso_em: new Date().toISOString() }).eq("id", data.id);
  const apelido = lerApelido(
    req.headers.get("x-agente") ?? new URL(req.url).searchParams.get("agente"),
  );
  return { id: String(data.id), nome: apelido ?? String(data.nome) };
}
