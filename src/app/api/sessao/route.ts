/**
 * Renova a sessão quando o token do navegador está para vencer: o `getUser`
 * do servidor troca o token e regrava o cookie. Chamado pela tela quando
 * falta pouco para o token vencer (ver `src/lib/supabase/token.ts`).
 */
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return NextResponse.json(
    { ok: Boolean(user) },
    { status: user ? 200 : 401, headers: { "Cache-Control": "no-store" } },
  );
}
