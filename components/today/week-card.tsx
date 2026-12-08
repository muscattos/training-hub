import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { categoryColor, categoryLabel } from "@/lib/calendar/category";
import { cn } from "@/lib/utils";
import type { TodayWeek, WeekDot } from "@/lib/today/week";

const DAY = ["Po", "Út", "St", "Čt", "Pá", "So", "Ne"];
const STATUS_TEXT = { planned: "naplánováno", done: "splněno", partial: "částečně", skipped: "vynecháno" } as const;

const km = (v: number) => v.toLocaleString("cs-CZ", { maximumFractionDigits: 1 });

function hours(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  return h ? `${h} h ${m} min` : `${m} min`;
}

/** One workout in a day cell: filled = done, half = partial, red outline = skipped, outline = planned. */
function Dot({ dot }: { dot: WeekDot }) {
  const color = categoryColor(dot.sport);
  if (dot.kind === "extra") {
    return <span className="size-3 rounded-[2px]" style={{ background: color }} title={`${dot.title} (navíc, ${categoryLabel(dot.sport)})`} />;
  }
  const label = `${dot.title}: ${dot.started ? "rozcvičeno" : STATUS_TEXT[dot.status]}`;
  if (dot.status === "done") return <span className="size-3 rounded-full" style={{ background: color }} title={label} />;
  if (dot.status === "partial")
    return <span className="size-3 rounded-full border-2" style={{ borderColor: color, background: `${color}80` }} title={label} />;
  if (dot.status === "skipped") return <span className="size-3 rounded-full border-2 border-destructive" title={label} />;
  return <span className={cn("size-3 rounded-full border-2", dot.started && "animate-pulse")} style={{ borderColor: color }} title={label} />;
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="flex flex-col">
      <span className="text-muted-foreground text-xs">{label}</span>
      <span className="font-semibold tabular-nums">
        {value}
        {sub && <span className="text-muted-foreground text-xs font-normal"> {sub}</span>}
      </span>
    </div>
  );
}

/** Mon–Sun at a glance: what was planned and done each day, and the week's volume against the plan. */
export function WeekCard({ week, today }: { week: TodayWeek; today: string }) {
  const { totals, plans } = week;
  const hasRun = totals.runKm > 0 || week.plannedRunKm > 0;
  const hasRuck = totals.ruckKm > 0;
  return (
    <Card className="md:col-span-2">
      <CardHeader className="flex-row items-start justify-between gap-2">
        <div className="flex flex-col gap-1.5">
          <CardTitle>Tento týden</CardTitle>
          <CardDescription>Klepni na den a otevře se v kalendáři</CardDescription>
        </div>
        <Link href={`/calendar?date=${today}`} className="text-muted-foreground hover:text-foreground text-sm">
          Kalendář
        </Link>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ol className="grid grid-cols-7 gap-1" aria-label="Dny v týdnu">
          {week.days.map((d, i) => {
            const isToday = d.date === today;
            return (
              <li key={d.date}>
                <Link
                  href={`/calendar?date=${d.date}`}
                  className={cn(
                    "hover:bg-accent flex min-h-16 flex-col items-center gap-1.5 rounded-lg border px-0.5 py-1.5",
                    isToday ? "border-primary bg-primary/5" : "border-transparent",
                    d.date > today && "opacity-80",
                  )}
                  aria-label={`${DAY[i]} ${Number(d.date.slice(8))}.: ${d.dots.length ? d.dots.map((x) => x.title).join(", ") : "nic"}`}
                >
                  <span className={cn("text-xs", isToday ? "text-primary font-semibold" : "text-muted-foreground")}>
                    {DAY[i]} {Number(d.date.slice(8))}.
                  </span>
                  <span className="flex flex-wrap justify-center gap-1">
                    {d.dots.map((dot) => (
                      <Dot key={`${dot.kind}-${dot.id}`} dot={dot} />
                    ))}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>

        <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <Stat
            label="Splněno z plánu"
            value={plans.total ? `${plans.done} / ${plans.total}` : "–"}
            sub={plans.partial ? `+ ${plans.partial} částečně` : undefined}
          />
          {hasRun && <Stat label="Běh" value={`${km(totals.runKm)} km`} sub={week.plannedRunKm ? `z ${km(week.plannedRunKm)} km` : undefined} />}
          {hasRuck && <Stat label="Rucking" value={`${km(totals.ruckKm)} km`} sub={totals.ruckKgKm ? `${Math.round(totals.ruckKgKm)} kg·km` : undefined} />}
          <Stat label="Čas tréninku" value={totals.seconds ? hours(totals.seconds) : "–"} sub={totals.workouts ? `${totals.workouts}×` : undefined} />
        </div>
        {plans.skipped > 0 && (
          <p className="text-sm text-destructive">
            Vynecháno: {plans.skipped} {plans.skipped === 1 ? "trénink" : plans.skipped < 5 ? "tréninky" : "tréninků"}
          </p>
        )}
        <p className="text-muted-foreground text-xs">Plný kruh = splněno, obrys = naplánováno, červený obrys = vynecháno, čtvereček = trénink navíc.</p>
      </CardContent>
    </Card>
  );
}
