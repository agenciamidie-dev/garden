/**
 * Página inicial: leva ao Dashboard.
 */
import { redirect } from "next/navigation";

export default function Home() {
  redirect("/dashboard");
}
