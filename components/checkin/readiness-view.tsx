import { AlertTriangle, Info, TrendingDown, TrendingUp } from "lucide-react";
import { SERIES } from "@/lib/design/palette";
import { regionLabel, TISSUE_LABEL } from "@/lib/checkin/body";
import { goodnessColor, SCALE_TEXT } from "@/lib/checkin/labels";
import {
  goodness,
  LEVEL_COLOR,
  LEVEL_LABEL,
  SCALES,
  formatHours,
  type Alert,
  type ReadinessDay,
  type Trend,
} from "@/lib/checkin/score";
import { cn } from "@/lib/utils";
import { BodyFigure } from "./body-map";
import { Face } from "./mood-picker";

const WEEKDAY = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("cs-CZ", { weekday: "short" }).replace(".", "");

/** Circular gauge with the score in the middle. */
export function ScoreRing({ score, color, size = 112 }: { score: number; color: string; size?: number }) {
  const r = 44;
  const c = 2 * Math.PI * r;
  const arc = 0.75; // 270° gauge
  return (
    // overflow visible: the round caps of the arc must not be cut off at the edge of the box
    <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={`Připravenost ${score} ze 100`} className="shrink-0 overflow-visible">
      <g transform="rotate(135 50 50)">
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="color-mix(in oklch, var(--foreground) 12%, transparent)"
          strokeWidth="8"
          strokeLinecap="butt"
          strokeDasharray={`${c * arc} ${c}`}
        />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeLinecap="butt"
          // a flat cap, so the arc ends on the exact score; a tiny score still shows as a sliver
          strokeDasharray={`${Math.max(1.5, c * arc * (Math.min(100, Math.max(0, score)) / 100))} ${c}`}
        />
      </g>
      <text x="50" y="56" textAnchor="middle" className="fill-foreground font-display" style={{ fontSize: 34, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
        {score}
      </text>
      <text x="50" y="73" textAnchor="middle" className="fill-muted-foreground font-display" style={{ fontSize: 9, fontWeight: 600, letterSpacing: "0.08em" }}>
        ZE 100
      </text>
    </svg>
  );
}

/** Seven bars for the last 7 days, dashed line = personal average. */
export function WeekBars({ trend, height = 72 }: { trend: Trend; height?: number }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="relative flex items-end gap-1.5" style={{ height }}>
        {trend.baseline != null && (
          <div
            className="border-muted-foreground/60 pointer-events-none absolute inset-x-0 border-t border-dashed"
            style={{ bottom: `${trend.baseline}%` }}
            title={`Tvůj průměr ${Math.round(trend.baseline)}`}
          />
        )}
        {trend.days.map((d) => (
          <div key={d.date} className="flex h-full flex-1 flex-col justify-end" title={d.score == null ? "bez check-inu" : `${d.score}`}>
            {d.score == null ? (
              <div className="bg-muted h-1 rounded-full" />
            ) : (
              <div
                className="rounded-t-sm rounded-b-xs transition-[height] duration-200 ease-out"
                style={{ height: `${Math.max(4, d.score)}%`, background: LEVEL_COLOR[d.level!] }}
              />
            )}
          </div>
        ))}
      </div>
      <div className="text-muted-foreground flex gap-1.5 text-[11px]">
        {trend.days.map((d) => (
          <span key={d.date} className="flex-1 text-center">
            {WEEKDAY(d.date)}
          </span>
        ))}
      </div>
    </div>
  );
}

export function TrendLine({ trend }: { trend: Trend }) {
  if (trend.avg7 == null) return null;
  if (trend.baseline == null)
    return <p className="text-muted-foreground text-xs">Ø 7 dní {Math.round(trend.avg7)}. Tvůj průměr se ukáže po 5 check-inech.</p>;
  const diff = Math.round(trend.avg7 - trend.baseline);
  const Icon = diff >= 0 ? TrendingUp : TrendingDown;
  return (
    <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
      <Icon className={cn("size-3.5", diff >= 0 ? "text-success" : "text-warning")} />
      Ø 7 dní <b className="text-foreground">{Math.round(trend.avg7)}</b> · tvůj průměr {Math.round(trend.baseline)} (
      {diff > 0 ? "+" : ""}
      {diff})
    </p>
  );
}

export function AlertList({ alerts }: { alerts: Alert[] }) {
  if (alerts.length === 0) return null;
  return (
    <ul className="flex flex-col gap-2">
      {alerts.map((a, i) => (
        <li
          key={i}
          className={cn(
            "flex gap-2 rounded-lg border px-3 py-2 text-sm",
            a.severity === "warn" ? "border-warning/40 bg-warning/10" : "bg-muted/50",
          )}
        >
          {a.severity === "warn" ? (
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
          ) : (
            <Info className="text-muted-foreground mt-0.5 size-4 shrink-0" />
          )}
          <span>{a.text}</span>
        </li>
      ))}
    </ul>
  );
}

/** Full result of one day: gauge, level, trend, warnings, answers and pains. */
export function ReadinessResult({
  day,
  trend,
  alerts,
  showWeight = true,
}: {
  day: ReadinessDay;
  trend: Trend;
  alerts: Alert[];
  showWeight?: boolean;
}) {
  const color = LEVEL_COLOR[day.level];
  const c = day.checkin;
  const diff = day.baseline == null ? null : Math.round(day.score - day.baseline);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <ScoreRing score={day.score} color={color} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span
            className="w-fit rounded-sm px-2.5 py-0.5 text-sm font-semibold"
            style={{ background: `color-mix(in oklch, ${color} 18%, transparent)`, color }}
          >
            {LEVEL_LABEL[day.level]}
          </span>
          {diff != null && (
            <span className="text-muted-foreground text-xs">
              {diff >= 0 ? "+" : ""}
              {diff} proti tvému průměru ({Math.round(day.baseline!)})
            </span>
          )}
          <ul className="text-muted-foreground mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
            {day.readiness.parts.map((p) => (
              <li key={p.label}>
                {p.label} <b className={cn(p.points < 0 ? "text-warning" : "text-foreground")}>{p.points > 0 ? Math.round(p.points) : p.points}</b>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <AlertList alerts={alerts} />

      <div className="flex flex-col gap-1.5">
        <WeekBars trend={trend} />
        <TrendLine trend={trend} />
      </div>

      <AnswersGrid day={day} showWeight={showWeight} />

      {c.pains.length > 0 && (
        <div className="grid grid-cols-[9rem_1fr] items-start gap-3">
          <div className="grid grid-cols-2 gap-1">
            <BodyFigure view="front" pains={c.pains} readOnly />
            <BodyFigure view="back" pains={c.pains} readOnly />
          </div>
          <ul className="flex flex-col gap-1.5 text-sm">
            {c.pains.map((p) => (
              <li key={p.region}>
                <span className="font-medium">{regionLabel(p.region)}</span>{" "}
                <span className="text-muted-foreground">
                  · {TISSUE_LABEL[p.tissue].toLowerCase()} · {p.intensity}/10
                </span>
                {p.note && <span className="text-muted-foreground block text-xs italic">„{p.note}“</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {c.note && <p className="text-muted-foreground text-sm whitespace-pre-line">📝 {c.note}</p>}
    </div>
  );
}

/** Compact grid of the six answers and the optional numbers. */
export function AnswersGrid({ day, showWeight }: { day: ReadinessDay; showWeight: boolean }) {
  const c = day.checkin;
  return (
    <div className="grid grid-cols-3 gap-2 text-xs sm:grid-cols-6">
      {SCALES.map((s) => (
        <div key={s.key} className="bg-muted/40 flex flex-col gap-0.5 rounded-lg px-2 py-1.5">
          <span className="text-muted-foreground">{SCALE_TEXT[s.key].label}</span>
          {s.key === "mood" ? (
            <span className="flex items-center gap-1 font-semibold">
              <Face value={c.mood} size={16} /> {SCALE_TEXT.mood.answers[c.mood - 1]}
            </span>
          ) : (
            <span className="font-semibold" style={{ color: goodnessColor(goodness(c[s.key], s.higherIsBetter)) }}>
              {SCALE_TEXT[s.key].answers[c[s.key] - 1]}
            </span>
          )}
        </div>
      ))}
      {c.sleep_hours != null && <Num label="Spánek" value={formatHours(c.sleep_hours)} />}
      {c.resting_hr != null && (
        <Num
          label="Klidový tep"
          value={`${c.resting_hr} bpm`}
          hint={day.rhrBaseline != null ? `Ø ${Math.round(day.rhrBaseline)}` : undefined}
        />
      )}
      {showWeight && c.weight_kg != null && <Num label="Váha" value={`${String(c.weight_kg).replace(".", ",")} kg`} />}
    </div>
  );
}

function Num({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="bg-muted/40 flex flex-col gap-0.5 rounded-lg px-2 py-1.5">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-semibold tabular-nums">
        {value} {hint && <span className="text-muted-foreground font-normal">{hint}</span>}
      </span>
    </div>
  );
}

/** Readiness (line) against daily training load (bars) over ~4 weeks. */
export function ReadinessLoadChart({
  days,
}: {
  days: { date: string; score: number | null; level: ReadinessDay["level"] | null; load: number }[];
}) {
  const W = 320;
  const H = 120;
  const pad = 4;
  const n = days.length;
  const step = (W - pad * 2) / n;
  const maxLoad = Math.max(50, ...days.map((d) => d.load));
  const x = (i: number) => pad + step * i + step / 2;
  const y = (score: number) => H - 10 - (score / 100) * (H - 20);
  const points = days.map((d, i) => (d.score == null ? null : ([x(i), y(d.score)] as const)));
  // break the line at missing days
  const segments: string[] = [];
  let cur = "";
  for (const p of points) {
    if (!p) {
      if (cur) segments.push(cur);
      cur = "";
      continue;
    }
    cur += `${cur ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)} `;
  }
  if (cur) segments.push(cur);

  return (
    <div className="flex flex-col gap-1.5">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Připravenost a zátěž za 4 týdny">
        {[25, 50, 75].map((g) => (
          <line key={g} x1={0} x2={W} y1={y(g)} y2={y(g)} stroke="var(--border)" strokeWidth={0.6} />
        ))}
        {days.map((d, i) =>
          d.load > 0 ? (
            <rect
              key={d.date}
              x={x(i) - step * 0.32}
              width={step * 0.64}
              y={H - 10 - (d.load / maxLoad) * (H - 30)}
              height={(d.load / maxLoad) * (H - 30)}
              rx={1.5}
              fill="var(--muted-foreground)"
              opacity={0.28}
            >
              <title>{`${d.date}: zátěž ${Math.round(d.load)} hrTSS`}</title>
            </rect>
          ) : null,
        )}
        {segments.map((s, i) => (
          <path key={i} d={s} fill="none" stroke={SERIES.blue} strokeWidth={2} strokeLinejoin="round" />
        ))}
        {days.map((d, i) =>
          d.score != null ? (
            <circle key={d.date} cx={x(i)} cy={y(d.score)} r={2.6} fill={LEVEL_COLOR[d.level!]} stroke="var(--card)" strokeWidth={1}>
              <title>{`${d.date}: připravenost ${d.score}`}</title>
            </circle>
          ) : null,
        )}
      </svg>
      <div className="text-muted-foreground flex flex-wrap justify-between gap-2 text-[11px]">
        <span>
          <span className="mr-1 inline-block h-0.5 w-3 align-middle" style={{ background: SERIES.blue }} aria-hidden />připravenost ·{" "}
          <span className="bg-muted-foreground/60 mr-1 inline-block size-2 rounded-xs align-middle" aria-hidden />denní zátěž (hrTSS)
        </span>
        <span>
          {days.length > 0 && `${WEEKDAY(days[0].date)} ${days[0].date.slice(8)}.${days[0].date.slice(5, 7)}. – dnes`}
        </span>
      </div>
    </div>
  );
}
