/**
 * Ajudantes das rotas da API dos agentes: exige chave válida, lê o JSON e
 * devolve a resposta no formato padrão.
 */
import "server-only";
import { NextResponse } from "next/server";
import { autenticar, type Agente } from "./agentes";
import type { Resposta } from "./servico-leads";

export function responder(r: Resposta) {
  return NextResponse.json(r.corpo, { status: r.status });
}

export async function comAgente(req: Request, fazer: (a: Agente) => Promise<Resposta>) {
  const agente = await autenticar(req);
  if (!agente) {
    return NextResponse.json({ erro: "Chave de agente ausente ou inválida." }, { status: 401 });
  }
  try {
    return responder(await fazer(agente));
  } catch {
    return NextResponse.json({ erro: "Erro interno." }, { status: 500 });
  }
}

/** Corpo JSON da requisição, ou undefined se não for JSON válido. */
export async function lerJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return undefined;
  }
}
