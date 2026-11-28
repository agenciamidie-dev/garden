/**
 * Logo do Garden: o símbolo do "G" (redesenhado em vetor a partir da
 * identidade visual) e o nome. O mesmo desenho é o ícone da aba
 * (src/app/icon.svg); se mudar um, mude o outro.
 */
import { cn } from "@/lib/utils";

export function Marca({ className }: { className?: string }) {
  return (
    <svg viewBox="-3 -1.6 106 106" aria-hidden="true" className={cn("text-marca", className)}>
      <path fill="currentColor" d="M3 40A46 46 0 0 1 92 30Q48 4 3 40Z" />
      <path fill="currentColor" d="M41 52L97 51A46 46 0 0 1 4 62Q46 112 86 60Q64 54 41 52Z" />
    </svg>
  );
}

export function Logo({ className, tamanho = "md" }: { className?: string; tamanho?: "md" | "lg" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center font-semibold tracking-tight",
        tamanho === "lg" ? "gap-3 text-3xl" : "gap-2 text-lg",
        className,
      )}
    >
      <Marca className={tamanho === "lg" ? "size-10" : "size-7"} />
      Garden
    </span>
  );
}
