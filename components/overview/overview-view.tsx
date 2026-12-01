import Link from "next/link";
import { Battery, Gauge, TrendingUp } from "lucide-react";
import { StatTile } from "@/components/ui/stat-tile";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/layout/empty-state";
import { ActivityList } from "@/components/activity/activity-list";
import { EfChart, FitnessChart } from "@/components/charts/fitness-chart";
import type { ActivityListRow } from "@/lib/activities/queries";
import { categoryColor, categoryLabel } from "@/lib/calendar/category";
import { STATUS_ICON } from "@/lib/calendar/events";
import { formatDistance } from "@/lib/format";
import type { Overview } from "@/lib/overview/build";
import { ReadinessCard } from "@/components/checkin/readiness-card";
import type { ReadinessSnapshot } from "@/lib/checkin/queries";

function hours(s: number) {
  const h = s / 3600;
  return `${h.toLocaleString("cs-CZ", { maximumFractionDigits: 1 })} h`;
}
function dayShort(d: string) {
  return new Date(`${d}T12:00:00Z`).toLocaleDateString("cs-CZ", { weekday: "short", day: "numeric", month: "numeric" });
}
function pct(v: number) {
  return `${Math.round(v * 100)} %`;
}
const cssPct = (v: number) => `${(v * 100).toFixed(1)}%`;

/** Overview cards. Used by the owner's home page and by the read-only shared view. */
export function OverviewView({
  data,
  recent,
  hrefBase,
  calendarHref,
  readiness,
  checkinHref,
}: {
  data: Overview;
  recent: ActivityListRow[];
  hrefBase: string;
  calendarHref: string;
  readiness?: ReadinessSnapshot;
  /** Owner only: link to fill in today's check-in */
  checkinHref?: string;
}) {
  const { week, fitness, volumes, intensity, efTrend } = data;
  const last = fitness[fitness.length - 1];
  const hasLoad = fitness.some((d) => d.load > 0);
  const maxWeek = Math.max(1, ...volumes.map((v) => v.total));
  const categories = [...new Set(volumes.flatMap((v) => Object.keys(v.byCategory)))];

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {readiness && <ReadinessCard snapshot={readiness} checkinHref={checkinHref} />}
      <Card>
        <CardHeader>
          <CardTitle>Tento týden vs. plán</CardTitle>
          <CardDescription>
            {dayShort(week.start)} – {dayShort(week.end)}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <table className="w-full text-sm tabular-nums">
            <thead className="text-muted-foreground text-left text-xs">
              <tr>
                <th className="py-1 pr-3 font-medium" />
                <th className="py-1 pr-3 text-right font-medium">Plán</th>
                <th className="py-1 text-right font-medium">Skutečnost</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t">
                <td className="text-muted-foreground py-1 pr-3">Tréninky</td>
                <td className="py-1 pr-3 text-right">{week.planned.count}</td>
                <td className="py-1 text-right">{week.actual.count}</td>
              </tr>
              <tr className="border-t">
                <td className="text-muted-foreground py-1 pr-3">Čas</td>
                <td className="py-1 pr-3 text-right">{week.planned.seconds ? hours(week.planned.seconds) : "–"}</td>
                <td className="py-1 text-right">{hours(week.actual.seconds)}</td>
              </tr>
              <tr className="border-t">
                <td className="text-muted-foreground py-1 pr-3">Vzdálenost</td>
                <td className="py-1 pr-3 text-right">{week.planned.meters ? formatDistance(week.planned.meters) : "–"}</td>
                <td className="py-1 text-right">{formatDistance(week.actual.meters)}</td>
              </tr>
            </tbody>
          </table>
          {week.plans.length > 0 ? (
            <ul className="flex flex-col gap-1 text-sm">
              {week.plans.map((p) => (
                <li key={p.id} className="flex gap-2">
                  <span className="text-muted-foreground w-20 shrink-0">{dayShort(p.date)}</span>
                  <span style={{ color: categoryColor(p.sport) }}>●</span>
                  <span>
                    {STATUS_ICON[p.status]}
                    {p.title}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground text-sm">
              Na tento týden není nic naplánováno.{" "}
              <Link href={calendarHref} className="underline">
                Kalendář
              </Link>
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Zátěž</CardTitle>
          <CardDescription>Fitness, únava a forma za 90 dní (z hrTSS)</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {hasLoad && last ? (
            <>
              <div className="grid grid-cols-3 gap-2">
                <StatTile label="Fitness" value={String(Math.round(last.ctl))} icon={TrendingUp} accent="#3b82f6" size="lg" />
                <StatTile label="Únava" value={String(Math.round(last.atl))} icon={Battery} accent="#ef4444" size="lg" />
                <StatTile label="Forma" value={String(Math.round(last.tsb))} icon={Gauge} accent="#22c55e" size="lg" />
              </div>
              <FitnessChart data={fitness} />
              {data.missingLoad > 0 && (
                <p className="text-muted-foreground text-xs">
                  {data.missingLoad} tréninků za 90 dní nemá spočítanou zátěž (chybí tep nebo metriky), počítají se jako 0.
                </p>
              )}
            </>
          ) : (
            <EmptyState title="Zatím bez dat">Zátěž se počítá z tepu, zatím tu žádná není.</EmptyState>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Objem po týdnech</CardTitle>
          <CardDescription>Hodiny za posledních 12 týdnů podle sportu</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex h-40 items-end gap-1">
            {volumes.map((v) => (
              <div key={v.week} className="flex h-full flex-1 flex-col justify-end" title={`${dayShort(v.week)}: ${hours(v.total)}`}>
                {categories.map((c) =>
                  v.byCategory[c] ? (
                    <div
                      key={c}
                      className="first:rounded-t-sm"
                      style={{ height: `${(v.byCategory[c] / maxWeek) * 100}%`, background: categoryColor(c) }}
                    />
                  ) : null,
                )}
              </div>
            ))}
          </div>
          <div className="text-muted-foreground flex justify-between text-xs">
            <span>{dayShort(volumes[0].week)}</span>
            <span>tento týden: {hours(volumes[volumes.length - 1].total)}</span>
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
            {categories.map((c) => (
              <span key={c}>
                <span style={{ color: categoryColor(c) }}>■</span> {categoryLabel(c)}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Rozložení intenzity</CardTitle>
          <CardDescription>Čas v tepových zónách za 4 týdny</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {intensity.total > 0 ? (
            <>
              <div className="flex h-6 overflow-hidden rounded-full">
                <div style={{ width: cssPct(intensity.low), background: "#16a34a" }} />
                <div style={{ width: cssPct(intensity.moderate), background: "#ca8a04" }} />
                <div style={{ width: cssPct(intensity.high), background: "#dc2626" }} />
              </div>
              <div className="grid grid-cols-3 gap-2 text-sm">
                <div>
                  <div className="text-muted-foreground text-xs">Nízká (Z1–2)</div>
                  {pct(intensity.low)}
                </div>
                <div>
                  <div className="text-muted-foreground text-xs">Střední (Z3)</div>
                  {pct(intensity.moderate)}
                </div>
                <div>
                  <div className="text-muted-foreground text-xs">Vysoká (Z4–5)</div>
                  {pct(intensity.high)}
                </div>
              </div>
              <p className="text-muted-foreground text-xs">
                Celkem {hours(intensity.total)} s tepem. Polarizovaný trénink cílí zhruba na 80 % nízké intenzity.
              </p>
            </>
          ) : (
            <EmptyState title="Zatím bez dat" />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Aerobní efektivita běhu</CardTitle>
          <CardDescription>Efficiency factor za 90 dní, vyšší = rychleji při stejném tepu</CardDescription>
        </CardHeader>
        <CardContent>{efTrend.length >= 2 ? <EfChart data={efTrend} /> : <EmptyState title="Málo běhů s tepem" />}</CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Poslední tréninky</CardTitle>
          <CardDescription>5 nejnovějších aktivit</CardDescription>
        </CardHeader>
        <CardContent>
          {recent.length === 0 ? <EmptyState title="Žádné aktivity" /> : <ActivityList activities={recent} hrefBase={hrefBase} />}
        </CardContent>
      </Card>
    </div>
  );
}
