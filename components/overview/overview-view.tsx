import { SERIES, ZONE_COLORS } from "@/lib/design/palette";
import Link from "next/link";
import { Battery, Gauge, TrendingUp } from "lucide-react";
import { StatTile } from "@/components/ui/stat-tile";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/layout/empty-state";
import { ActivityList } from "@/components/activity/activity-list";
import { VolumeChart } from "@/components/overview/volume-chart";
import { EfChart, FitnessPanel } from "@/components/charts/fitness-chart";
import type { ActivityListRow } from "@/lib/activities/queries";
import { categoryColor } from "@/lib/calendar/category";
import { StatusMark } from "@/components/today/status-mark";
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
          <div className="-mx-1 overflow-x-auto px-1">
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
</div>
          {week.plans.length > 0 ? (
            <ul className="flex flex-col gap-1 text-sm">
              {week.plans.map((p) => (
                <li key={p.id} className="flex gap-2">
                  <span className="text-muted-foreground w-20 shrink-0">{dayShort(p.date)}</span>
                  <span className="mt-1.5 size-2.5 shrink-0 rounded-xs" style={{ background: categoryColor(p.sport) }} aria-hidden />
                  <span className="inline-flex items-center gap-1.5">
                    <StatusMark status={p.status} />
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
          <CardDescription>Fitness, únava a forma z hrTSS</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {hasLoad && last ? (
            <>
              <div className="grid grid-cols-3 gap-2">
                <StatTile label="Fitness" value={String(Math.round(last.ctl))} icon={TrendingUp} accent={SERIES.blue} size="lg" />
                <StatTile label="Únava" value={String(Math.round(last.atl))} icon={Battery} accent={SERIES.orange} size="lg" />
                <StatTile label="Forma" value={String(Math.round(last.tsb))} icon={Gauge} accent={SERIES.green} size="lg" />
              </div>
              <FitnessPanel data={fitness} />
              {data.missingLoad > 0 && (
                <p className="text-muted-foreground text-xs">
                  {data.missingLoad} tréninků za 90 dní nemá spočítanou zátěž (chybí tep nebo metriky), počítají se jako 0.
                </p>
              )}
            </>
          ) : (
            <EmptyState title="Zatím bez dat">
              Zátěž (hrTSS) se počítá z tepu a potřebuje v Profilu vyplněný tep na prahu (LTHR), klidový a maximální tep. Bez nich se
              ukáže jen TRIMP v detailu tréninku.
            </EmptyState>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Objem po týdnech</CardTitle>
          <CardDescription>Hodiny za posledních 12 týdnů podle sportu</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <VolumeChart volumes={volumes} calendarHref={calendarHref} />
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
              <div className="flex h-6 gap-0.5 overflow-hidden rounded-sm">
                {intensity.low > 0 && <div style={{ flex: `${intensity.low} 1 0`, background: ZONE_COLORS[1] }} />}
                {intensity.moderate > 0 && <div style={{ flex: `${intensity.moderate} 1 0`, background: ZONE_COLORS[3] }} />}
                {intensity.high > 0 && <div style={{ flex: `${intensity.high} 1 0`, background: ZONE_COLORS[5] }} />}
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
