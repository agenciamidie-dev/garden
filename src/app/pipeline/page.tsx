/**
 * Tela do pipeline (kanban de prospecção).
 */
import type { Metadata } from "next";
import { Quadro } from "./quadro";

export const metadata: Metadata = { title: "Pipeline | Garden" };

export default function PipelinePage() {
  return <Quadro />;
}
