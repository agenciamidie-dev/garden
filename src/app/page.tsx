/**
 * Página inicial: por enquanto leva direto ao pipeline.
 */
import { redirect } from "next/navigation";

export default function Home() {
  redirect("/pipeline");
}
