"use client";

import { useId, useState } from "react";
import type { DailyCount } from "@/lib/domain/dashboard";

/**
 * Leads por dia, em área, para o cartão escuro do Dashboard (copiado do MIDIE360). Uma série só: o
 * título do cartão já diz o que é, então não tem legenda. Passar o mouse
 * mostra o dia e o número.
 */
const W = 600;
const H = 150;
const PAD_TOP = 12;
const PAD_BOTTOM = 4;

function formatDay(day: string): string {
  const [, m, d] = day.split("-");
  return `${d}/${m}`;
}

export function GraficoLeads({ data }: { data: DailyCount[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const gradId = useId();

  if (data.length < 2) return null;

  const max = Math.max(1, ...data.map((d) => d.count));
  const x = (i: number) => (i / (data.length - 1)) * W;
  const y = (v: number) => PAD_TOP + (1 - v / max) * (H - PAD_TOP - PAD_BOTTOM);

  const line = data.map((d, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(d.count)}`).join(" ");
  const area = `${line} L${W},${H} L0,${H} Z`;

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const rel = (e.clientX - rect.left) / rect.width;
    setHover(Math.max(0, Math.min(data.length - 1, Math.round(rel * (data.length - 1)))));
  }

  const ponto = hover !== null ? data[hover] : null;

  return (
    <div>
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="h-36 w-full touch-none"
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          role="img"
          aria-label={`Leads por dia nos últimos ${data.length} dias`}
        >
          <defs>
            <linearGradient id={gradId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.35" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={area} fill={`url(#${gradId})`} />
          <path
            d={line}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
          {hover !== null && ponto ? (
            <line
              x1={x(hover)}
              x2={x(hover)}
              y1={0}
              y2={H}
              stroke="var(--hero-muted)"
              strokeWidth="1"
              strokeDasharray="3 3"
              vectorEffect="non-scaling-stroke"
            />
          ) : null}
        </svg>
        {hover !== null && ponto ? (
          <>
            <span
              className="bg-accent ring-hero pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2"
              style={{
                left: `${(hover / (data.length - 1)) * 100}%`,
                top: `${(y(ponto.count) / H) * 100}%`,
              }}
            />
            <div
              className="bg-surface text-ink pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full rounded-lg px-2.5 py-1.5 text-xs whitespace-nowrap shadow-lg"
              style={{
                left: `clamp(48px, ${(hover / (data.length - 1)) * 100}%, calc(100% - 48px))`,
              }}
            >
              <span className="text-muted">{formatDay(ponto.day)}</span>{" "}
              <span className="font-semibold tabular-nums">
                {ponto.count} {ponto.count === 1 ? "lead" : "leads"}
              </span>
            </div>
          </>
        ) : null}
      </div>
      <div className="text-hero-muted mt-2 flex justify-between text-[11px] tabular-nums">
        <span>{formatDay(data[0]?.day ?? "")}</span>
        <span>hoje</span>
      </div>
    </div>
  );
}
