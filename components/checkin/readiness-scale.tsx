import { LEVEL_THRESHOLDS } from "@/lib/checkin/score";

const TICKS = Array.from({ length: 21 }, (_, i) => i * 5);

/**
 * Readiness on a linear instrument scale 0–100: three bands (rest / caution / ready) as quiet tints,
 * ticks every 5, a needle at today's score and a faint mark at the athlete's own average.
 */
export function ReadinessScale({ score, baseline }: { score: number; baseline?: number | null }) {
  const pct = (v: number) => `${Math.max(0, Math.min(100, v))}%`;
  const { amber, green } = LEVEL_THRESHOLDS;
  return (
    <div className="relative pt-1.5 pb-4" role="img" aria-label={`Skóre ${score} ze 100${baseline != null ? `, tvůj průměr ${Math.round(baseline)}` : ""}`}>
      <div className="relative flex h-2 gap-0.5 overflow-hidden rounded-xs">
        <span className="bg-destructive/35" style={{ flex: `${amber} 1 0` }} />
        <span className="bg-warning/35" style={{ flex: `${green - amber} 1 0` }} />
        <span className="bg-success/35" style={{ flex: `${100 - green} 1 0` }} />
      </div>
      <div className="absolute inset-x-0 top-[1.125rem] h-1.5" aria-hidden>
        {TICKS.map((t) => (
          <span key={t} className="bg-border absolute top-0 w-px" style={{ left: pct(t), height: t % 25 === 0 ? 6 : 3 }} />
        ))}
      </div>
      <div className="text-muted-foreground num absolute inset-x-0 top-6 text-[11px]" aria-hidden>
        {[0, 50, 100].map((t) => (
          <span key={t} className="absolute -translate-x-1/2 first:translate-x-0 last:-translate-x-full" style={{ left: pct(t) }}>
            {t}
          </span>
        ))}
      </div>
      {baseline != null && (
        <span className="bg-muted-foreground absolute top-0.5 h-4 w-px opacity-70" style={{ left: pct(baseline) }} aria-hidden />
      )}
      <span
        className="bg-foreground ring-background absolute top-0 h-5 w-[3px] -translate-x-1/2 rounded-full ring-2"
        style={{ left: pct(score) }}
        aria-hidden
      />
    </div>
  );
}
