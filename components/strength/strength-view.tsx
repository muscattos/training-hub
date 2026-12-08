import Link from "next/link";
import { CATEGORY_COLORS } from "@/lib/calendar/category";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/layout/empty-state";
import { ExerciseProgress } from "@/components/programs/exercise-progress";
import { StatTile } from "@/components/ui/stat-tile";
import type { StrengthSet } from "@/lib/strength/queries";
import { exerciseSummaries, weeklyStrength } from "@/lib/strength/summary";
import { cn } from "@/lib/utils";

const kg = (n: number) => `${Math.round(n).toLocaleString("cs-CZ")} kg`;
const dayShort = (d: string) => {
  const [, m, day] = d.split("-");
  return `${Number(day)}. ${Number(m)}.`;
};

/**
 * Výkon → Síla: weekly strength volume and every exercise ever logged, with e1RM trend.
 * `selected` (from ?cvik=) opens the charts of one exercise. Used by the owner and the shared view.
 */
export function StrengthView({
  sets,
  names,
  today,
  selected,
  hrefBase,
}: {
  sets: StrengthSet[];
  names: Map<string, string>;
  today: string;
  selected?: string;
  /** Page URL; exercise links append ?cvik=<id>. */
  hrefBase: string;
}) {
  if (!sets.length) {
    return (
      <EmptyState title="Zatím žádné odcvičené série">
        Až odcvičíš jednotku z programu nebo vlastní jednotku, objeví se tu progrese cviků.
      </EmptyState>
    );
  }
  const weeks = weeklyStrength(sets, today);
  const rows = exerciseSummaries(sets, today);
  const last4 = weeks.slice(-4);
  const maxTonnage = Math.max(1, ...weeks.map((w) => w.tonnage));
  const name = (id: string) => names.get(id) ?? id;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Posledních 28 dní</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-3 gap-3">
          <StatTile size="sm" label="Tréninky" value={String(last4.reduce((s, w) => s + w.workouts, 0))} />
          <StatTile size="sm" label="Série" value={String(last4.reduce((s, w) => s + w.sets, 0))} />
          <StatTile size="sm" label="Tonáž" value={kg(last4.reduce((s, w) => s + w.tonnage, 0))} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tonáž po týdnech</CardTitle>
          <CardDescription>Součet kg × opakování za 12 týdnů</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex h-28 items-end gap-1" role="img" aria-label="Tonáž po týdnech">
            {weeks.map((w) => (
              <div
                key={w.week}
                title={`Týden od ${dayShort(w.week)}: ${kg(w.tonnage)}, ${w.sets} sérií`}
                className="flex-1 rounded-t-sm"
                style={{ height: `${Math.max(2, (w.tonnage / maxTonnage) * 100)}%`, opacity: w.tonnage ? 1 : 0.25, background: CATEGORY_COLORS.strength }}
              />
            ))}
          </div>
          <div className="text-muted-foreground mt-1 flex justify-between text-[11px]">
            <span>{dayShort(weeks[0].week)}</span>
            <span>tento týden</span>
          </div>
        </CardContent>
      </Card>

      <Card className="md:col-span-2">
        <CardHeader>
          <CardTitle>Cviky</CardTitle>
          <CardDescription>Z programu i z vlastních jednotek. Klepnutím otevřeš graf.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col">
          {rows.map((r) => {
            const open = r.exercise_id === selected;
            return (
              <div key={r.exercise_id} className="border-t first:border-t-0">
                <Link
                  href={open ? hrefBase : `${hrefBase}?cvik=${encodeURIComponent(r.exercise_id)}`}
                  scroll={false}
                  className={cn("hover:bg-accent -mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5", open && "bg-accent")}
                >
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium">{name(r.exercise_id)}</span>
                    <span className="text-muted-foreground text-xs">
                      naposledy {dayShort(r.lastDate)} · {r.days}× celkem
                    </span>
                  </div>
                  <div className="flex shrink-0 flex-col items-end tabular-nums">
                    {r.lastE1rm !== null ? <span className="text-sm font-medium">{kg(r.lastE1rm)}</span> : null}
                    {r.trendPct !== null && (
                      <span className={cn("text-xs", r.trendPct >= 0 ? "text-success" : "text-destructive")}>
                        {r.trendPct >= 0 ? "+" : ""}
                        {r.trendPct.toFixed(1)} % za 4 týdny
                      </span>
                    )}
                  </div>
                </Link>
                {open && (
                  <div className="pt-2 pb-4">
                    <ExerciseProgress sets={sets} exerciseId={r.exercise_id} name={name(r.exercise_id)} />
                  </div>
                )}
              </div>
            );
          })}
          <p className="text-muted-foreground pt-3 text-xs">Číslo vpravo je odhad 1RM (Epley) z posledního tréninku s kilogramy.</p>
        </CardContent>
      </Card>
    </div>
  );
}
