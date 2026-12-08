import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CheckinForm } from "@/components/checkin/checkin-form";
import { WatchStrip } from "@/components/checkin/watch-strip";
import { ReadinessLoadChart, ReadinessResult, TrendLine, WeekBars } from "@/components/checkin/readiness-view";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { addDays, isIsoDay } from "@/lib/calendar/dates";
import { loadDailyLoad, loadReadinessSnapshot } from "@/lib/checkin/queries";
import { hasWatchData } from "@/lib/checkin/watch";
import { loadDailyHealth } from "@/lib/garmin/health-db";
import { pragueToday } from "@/lib/overview/queries";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

const longDay = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("cs-CZ", { weekday: "long", day: "numeric", month: "long" });

export default async function CheckinPage({ searchParams }: PageProps<"/checkin">) {
  const today = pragueToday();
  const raw = (await searchParams).date;
  const asked = typeof raw === "string" && isIsoDay(raw) ? raw : today;
  const date = asked > today ? today : asked;

  const supabase = await createClient();
  const chartFrom = addDays(date, -27);
  const [snap, load, health] = await Promise.all([
    loadReadinessSnapshot(supabase, date),
    loadDailyLoad(supabase, chartFrom, date),
    loadDailyHealth(supabase, date),
  ]);
  const watch = hasWatchData(health) ? { ...health, date } : null;

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-[2rem] leading-tight font-semibold">Ranní check-in</h1>
        <p className="text-muted-foreground text-sm first-letter:uppercase">
          {date === today ? "dnes, " : ""}
          {longDay(date)}
        </p>
      </div>
      <nav className="flex items-center gap-1" aria-label="Den">
        <DayLink date={addDays(date, -1)} label="Předchozí den">
          <ChevronLeft className="size-4" />
        </DayLink>
        {date !== today && (
          <Link href="/checkin" className="hover:bg-accent rounded-sm px-3 py-1.5 text-sm font-medium">
            Dnes
          </Link>
        )}
        <DayLink date={addDays(date, 1)} label="Další den" disabled={date >= today}>
          <ChevronRight className="size-4" />
        </DayLink>
      </nav>
    </div>
  );

  if (!snap.ready) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <div className="bg-card mx-auto max-w-md rounded-lg border p-6">
          <h2 className="font-display mb-2 text-xl font-semibold">Chybí tabulka pro check-in</h2>
          <p className="text-muted-foreground text-sm">
            Spusť v Supabase → SQL Editor migraci <code>supabase/migrations/20261201010000_daily_checkins.sql</code> a stránku
            obnov.
          </p>
          <p className="text-muted-foreground mt-2 text-xs opacity-70">Detail: {snap.error}</p>
        </div>
      </div>
    );
  }

  const { day, trend, alerts, series } = snap;
  const latest = (key: "weight_kg" | "resting_hr") =>
    [...series].reverse().find((d) => d.checkin[key] != null)?.checkin[key] ?? null;
  const byDate = new Map(series.map((d) => [d.date, d]));
  const chartDays = Array.from({ length: 28 }, (_, i) => {
    const d = addDays(chartFrom, i);
    const r = byDate.get(d);
    return { date: d, score: r?.score ?? null, level: r?.level ?? null, load: load.get(d) ?? 0 };
  });
  const hasHistory = series.length > 0;

  const form = (
    <CheckinForm
      key={date}
      date={date}
      initial={day?.checkin ?? null}
      rhrBaseline={day?.rhrBaseline ?? null}
      hints={{ weight_kg: latest("weight_kg"), resting_hr: latest("resting_hr") }}
      watch={watch}
    />
  );

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      {header}

      {day ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Připravenost</CardTitle>
              <CardDescription>Z pocitů, bolesti, spánku, klidového tepu, HRV a Body Battery proti tvému průměru</CardDescription>
            </CardHeader>
            <CardContent>
              <ReadinessResult day={day} trend={trend} alerts={alerts} />
            </CardContent>
          </Card>
          {watch && <WatchStrip watch={watch} />}
          <div className="flex flex-col gap-3">
            <h2 className="font-display text-xl font-semibold">Upravit check-in</h2>
            {form}
          </div>
        </>
      ) : (
        <>
          <p className="text-muted-foreground -mt-3 text-sm">
            Pět posuvníků, nálada a případně bolest. Zabere to asi 20 sekund.
          </p>
          {watch && <WatchStrip watch={watch} />}
          {form}
          {hasHistory && (
            <Card>
              <CardHeader>
                <CardTitle>Posledních 7 dní</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-1.5">
                <WeekBars trend={trend} />
                <TrendLine trend={trend} />
              </CardContent>
            </Card>
          )}
        </>
      )}

      {hasHistory && (
        <Card>
          <CardHeader>
            <CardTitle>Připravenost a zátěž</CardTitle>
            <CardDescription>4 týdny: jak se cítíš po tréninkových dnech</CardDescription>
          </CardHeader>
          <CardContent>
            <ReadinessLoadChart days={chartDays} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function DayLink({
  date,
  label,
  disabled,
  children,
}: {
  date: string;
  label: string;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  const cls = "flex size-9 items-center justify-center rounded-full border transition-colors";
  if (disabled)
    return (
      <span className={cn(cls, "opacity-30")} aria-disabled>
        {children}
      </span>
    );
  return (
    <Link href={`/checkin?date=${date}`} aria-label={label} title={label} className={cn(cls, "hover:bg-accent")}>
      {children}
    </Link>
  );
}
