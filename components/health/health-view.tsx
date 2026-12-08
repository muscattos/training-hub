import { LineChart } from "@/components/charts/line-chart";
import { EmptyState } from "@/components/layout/empty-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { trendTone, type HealthMetric } from "@/lib/health/series";
import { cn } from "@/lib/utils";

const fmt = (v: number, unit: string) => {
  const n = unit === "h" ? v.toLocaleString("cs-CZ", { maximumFractionDigits: 1 }) : Math.round(v).toLocaleString("cs-CZ");
  return unit ? `${n} ${unit}` : n;
};

const TONE = { good: "text-success", bad: "text-destructive", flat: "text-muted-foreground" };

function MetricCard({ m }: { m: HealthMetric }) {
  const tone = trendTone(m);
  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <CardTitle>{m.label}</CardTitle>
          <CardDescription>Průměr 7 dní proti 28 dnům</CardDescription>
        </div>
        {m.avg7 !== null && (
          <div className="flex flex-col items-end tabular-nums">
            <span className={cn("text-lg font-semibold", TONE[tone])}>{fmt(m.avg7, m.unit)}</span>
            {m.avg28 !== null && <span className="text-muted-foreground text-xs">28 dní: {fmt(m.avg28, m.unit)}</span>}
          </div>
        )}
      </CardHeader>
      <CardContent>
        <LineChart points={m.points} unit={m.unit} title={m.label} dots={m.points.length <= 20} />
      </CardContent>
    </Card>
  );
}

/** Výkon → Zdraví: 90-day trends of readiness and watch data. Shared with the coach without weight. */
export function HealthView({ metrics }: { metrics: HealthMetric[] }) {
  if (!metrics.length) {
    return (
      <EmptyState title="Zatím žádná data">Trendy se ukážou po prvních check-inech a synchronizaci zdravotních dat z hodinek.</EmptyState>
    );
  }
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
      {metrics.map((m) => (
        <MetricCard key={m.key} m={m} />
      ))}
    </div>
  );
}
