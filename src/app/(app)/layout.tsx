/**
 * Layout das telas logadas: confere o login e desenha a moldura com o menu.
 */
import { redirect } from "next/navigation";
import { Moldura } from "@/components/moldura";
import { usuarioAtual } from "@/lib/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await usuarioAtual();
  if (!u) redirect("/login");
  return <Moldura usuario={u.nome}>{children}</Moldura>;
}
