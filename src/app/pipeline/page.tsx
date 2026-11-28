/**
 * Endereço antigo do kanban: o pipeline agora é a tela Outbound.
 */
import { redirect } from "next/navigation";

export default function PipelineAntigo() {
  redirect("/outbound");
}
