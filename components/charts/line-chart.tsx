/**
 * Small line chart in plain SVG (no chart library). Dashed reference lines for targets.
 * One series in blue; an optional second one (e.g. the right side next to the left) in orange with a small legend.
 */

import { SERIES } from "@/lib/design/palette";

export type ChartPoint = { date: string; value: number; label?: string };
export type ChartRef = { label: string; value: number };

const W = 320;
const H = 140;
const PAD = { l: 34, r: 30, t: 10, b: 20 };

const short = (d: string) => {
  const [, m, day] = d.split("-");
  return `${Number(day)}. ${Number(m)}.`;
};
const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString("cs-CZ");

export function LineChart({
  points,
  refs = [],
  unit = "",
  title,
  dots = true,
  label,
  second,
}: {
  points: ChartPoint[];
  refs?: ChartRef[];
  unit?: string;
  title: string;
  /** Draw a dot per point (off for long daily series, where only the hover targets stay). */
  dots?: boolean;
  /** Legend name of the main series, shown only together with `second`. */
  label?: string;
  second?: { label: string; points: ChartPoint[] };
}) {
  const extra = second?.points.length ? second : null;
  if (!points.length && extra) return <LineChart points={extra.points} refs={refs} unit={unit} title={title} dots={dots} />;
  if (!points.length) return null;
  const all = extra ? [...points, ...extra.points] : points;
  const values = [...all.map((p) => p.value), ...refs.map((r) => r.value)];
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (lo === hi) {
    lo -= 1;
    hi += 1;
  }
  const span = hi - lo;
  lo -= span * 0.08;
  hi += span * 0.08;

  const times = all.map((p) => Date.parse(p.date));
  const t0 = Math.min(...times);
  const t1 = Math.max(...times);
  const first = all.find((p) => Date.parse(p.date) === t0)!;
  const latest = all.find((p) => Date.parse(p.date) === t1)!;
  const x = (d: string) => (t1 === t0 ? (PAD.l + W - PAD.r) / 2 : PAD.l + ((Date.parse(d) - t0) / (t1 - t0)) * (W - PAD.l - PAD.r));
  const top = extra ? PAD.t + 10 : PAD.t;
  const y = (v: number) => top + (1 - (v - lo) / (hi - lo)) * (H - top - PAD.b);
  const line = (ps: ChartPoint[]) => ps.map((p, i) => `${i ? "L" : "M"}${x(p.date).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const path = line(points);
  const last = points[points.length - 1];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full max-w-xl" role="img" aria-label={title}>
      <title>{title}</title>
      {/* axis labels: min / max of the data */}
      {[lo + (hi - lo) * 0.08, hi - (hi - lo) * 0.08].map((v, i) => (
        <g key={i}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} className="stroke-border" strokeWidth={1} />
          <text x={PAD.l - 4} y={y(v) + 3} textAnchor="end" className="fill-muted-foreground text-[11px] tabular-nums">
            {fmt(v)}
          </text>
        </g>
      ))}
      {refs.map((r) => (
        <g key={r.label}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(r.value)} y2={y(r.value)} className="stroke-muted-foreground" strokeWidth={1} strokeDasharray="3 3" />
          <text x={W - PAD.r + 3} y={y(r.value) + 3} className="fill-muted-foreground text-[11px]">
            {r.label}
          </text>
        </g>
      ))}
      <text x={PAD.l} y={H - 4} className="fill-muted-foreground text-[11px]">
        {short(first.date)}
      </text>
      {t1 !== t0 && (
        <text x={W - PAD.r} y={H - 4} textAnchor="end" className="fill-muted-foreground text-[11px]">
          {short(latest.date)}
        </text>
      )}
      {extra && (
        <g className="text-[11px]">
          <circle cx={PAD.l + 4} cy={6} r={3} fill={SERIES.blue} />
          <text x={PAD.l + 10} y={9} className="fill-muted-foreground">
            {label}
          </text>
          <circle cx={PAD.l + 44} cy={6} r={3} fill={SERIES.orange} />
          <text x={PAD.l + 50} y={9} className="fill-muted-foreground">
            {extra.label}
          </text>
        </g>
      )}
      {extra && (
        <>
          <path d={line(extra.points)} fill="none" stroke={SERIES.orange} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {extra.points.map((p, i) => (
            <circle key={i} cx={x(p.date)} cy={y(p.value)} r={4} fill={SERIES.orange} className="stroke-background" strokeWidth={2}>
              <title>{`${extra.label} ${short(p.date)}: ${p.label ?? `${fmt(p.value)} ${unit}`.trim()}`}</title>
            </circle>
          ))}
        </>
      )}
      <path d={path} fill="none" stroke={SERIES.blue} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i) => (
        <g key={i}>
          {dots && <circle cx={x(p.date)} cy={y(p.value)} r={4} fill={SERIES.blue} className="stroke-background" strokeWidth={2} />}
          {/* bigger invisible hit target with a native tooltip */}
          <circle cx={x(p.date)} cy={y(p.value)} r={dots ? 10 : 4} fill="transparent">
            <title>{`${extra ? `${label} ` : ""}${short(p.date)}: ${p.label ?? `${fmt(p.value)} ${unit}`.trim()}`}</title>
          </circle>
        </g>
      ))}
      <text x={x(last.date)} y={y(last.value) - 8} textAnchor="middle" className="fill-foreground text-[11px] font-medium tabular-nums">
        {fmt(last.value)}
      </text>
    </svg>
  );
}
