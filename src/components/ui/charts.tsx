import { num } from "@/lib/format";

/** Histogramme SVG accessible, rendu côté serveur (aucune dépendance). */
export function BarChart({
  data,
  height = 220,
  series,
}: {
  data: { label: string; values: number[] }[];
  height?: number;
  series: { name: string; color: string }[];
}) {
  const max = Math.max(1, ...data.flatMap((d) => d.values));
  const W = 640;
  const padL = 44;
  const padB = 28;
  const innerH = height - padB - 10;
  const groupW = (W - padL) / Math.max(1, data.length);
  const barW = Math.min(26, (groupW - 10) / series.length);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(max * t));
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${height}`} className="h-auto w-full" role="img" aria-label="Graphique">
        {ticks.map((t) => {
          const y = 10 + innerH - (t / max) * innerH;
          return (
            <g key={t}>
              <line x1={padL} x2={W} y1={y} y2={y} stroke="var(--border)" strokeDasharray="3 4" />
              <text x={padL - 6} y={y + 4} textAnchor="end" fontSize="10" fill="var(--muted)">
                {t >= 1000 ? `${Math.round(t / 1000)}k` : t}
              </text>
            </g>
          );
        })}
        {data.map((d, i) => {
          const gx = padL + i * groupW + (groupW - barW * series.length) / 2;
          return (
            <g key={d.label}>
              {d.values.map((v, j) => {
                const h = (v / max) * innerH;
                return (
                  <rect key={j} x={gx + j * barW} y={10 + innerH - h} width={barW - 3} height={Math.max(0, h)} rx="4" fill={series[j].color}>
                    <title>{`${d.label} · ${series[j].name} : ${num(v)} F CFA`}</title>
                  </rect>
                );
              })}
              <text x={padL + i * groupW + groupW / 2} y={height - 8} textAnchor="middle" fontSize="10.5" fill="var(--muted)">
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2 flex flex-wrap gap-4 text-xs text-muted">
        {series.map((s) => (
          <span key={s.name} className="inline-flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-sm" style={{ background: s.color }} /> {s.name}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}

export function ProgressBar({ value, max, tone = "bg-teal-500", label }: { value: number; max: number; tone?: string; label?: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="flex items-center gap-2">
      <div
        className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2"
        role="progressbar"
        aria-label={label ?? "Taux"}
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext={`${pct} %`}
      >
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="w-10 text-right text-xs font-semibold text-muted tabular-nums">{pct}%</span>
    </div>
  );
}

export function Donut({ value, total, label }: { value: number; total: number; label: string }) {
  const pct = total > 0 ? value / total : 0;
  const r = 42;
  const c = 2 * Math.PI * r;
  return (
    <div className="flex items-center gap-4">
      <svg viewBox="0 0 100 100" className="size-28 -rotate-90" role="img" aria-label={`${label} : ${Math.round(pct * 100)} %`}>
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="12" />
        <circle cx="50" cy="50" r={r} fill="none" stroke="#2bb3c0" strokeWidth="12" strokeDasharray={`${pct * c} ${c}`} strokeLinecap="round" />
      </svg>
      <div>
        <p className="text-3xl font-extrabold tabular-nums">{Math.round(pct * 100)} %</p>
        <p className="text-sm text-muted">{label}</p>
        <p className="text-xs text-muted">
          {value} sur {total}
        </p>
      </div>
    </div>
  );
}
