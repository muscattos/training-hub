import Link from "next/link";
import { Section } from "@/components/layout/section";
import { categoryColor, categoryLabel } from "@/lib/calendar/category";
import type { MobilityWeek } from "@/lib/today/mobility";
import type { TodayWeek, WeekDot } from "@/lib/today/week";
import { cn } from "@/lib/utils";

const DAY = ["Po", "Út", "St", "Čt", "Pá", "So", "Ne"];
const STATUS_TEXT = { planned: "naplánováno", done: "splněno", partial: "částečně", skipped: "vynecháno" } as const;

const km = (v: number) => v.toLocaleString("cs-CZ", { maximumFractionDigits: 1 });

function hours(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  return h ? `${h} h ${m} min` : `${m} min`;
}

/** One workout in a day: filled = done, half = partial, red outline = skipped, outline = planned, square = extra. */
function Dot({ dot }: { dot: WeekDot }) {
  const color = categoryColor(dot.sport);
  if (dot.kind === "extra") {
    return <span className="size-3 rounded-xs" style={{ background: color }} title={`${dot.title} (navíc, ${categoryLabel(dot.sport)})`} />;
  }
  const label = `${dot.title}: ${dot.started ? "rozcvičeno" : STATUS_TEXT[dot.status]}`;
  if (dot.status === "done") return <span className="size-3 rounded-full" style={{ background: color }} title={label} />;
  if (dot.status === "partial")
    return <span className="size-3 rounded-full border-2" style={{ borderColor: color, background: `${color}80` }} title={label} />;
  if (dot.status === "skipped") return <span className="border-destructive size-3 rounded-full border-2" title={label} />;
  return <span className={cn("size-3 rounded-full border-2", dot.started && "animate-pulse")} style={{ borderColor: color }} title={label} />;
}

/** Instrument readout: caps label, condensed value, muted unit or context. */
function Readout({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "success" }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="label-caps truncate">{label}</span>
      <span className={cn("font-display num text-xl leading-none font-semibold", tone === "success" && "text-success")}>
        {value}
        {sub && <span className="text-muted-foreground font-sans text-xs font-normal"> {sub}</span>}
      </span>
    </div>
  );
}

/**
 * Mon–Sun as a ruler with two tracks: the workouts of each day (plan against reality) and, when the
 * program asks for it, the mobility days. Below it the week's volume as readouts.
 */
export function WeekCard({ week, today, mobility }: { week: TodayWeek; today: string; mobility?: MobilityWeek }) {
  const { totals, plans } = week;
  const hasRun = totals.runKm > 0 || week.plannedRunKm > 0;
  const hasRuck = totals.ruckKm > 0;
  const showMobility = !!mobility && (mobility.planned > 0 || mobility.done > 0);
  return (
    <Section title="Tento týden" href={`/calendar?date=${today}`} hrefLabel="Kalendář">
      <div className="flex flex-col gap-2">
        <ol className="grid grid-cols-7" aria-label="Dny v týdnu">
          {week.days.map((d, i) => {
            const isToday = d.date === today;
            const past = d.date < today;
            return (
              <li key={d.date} className="border-border/70 border-l first:border-l-0">
                <Link
                  href={`/calendar?date=${d.date}`}
                  aria-current={isToday ? "date" : undefined}
                  className={cn(
                    "group hover:bg-accent/60 relative flex min-h-[4.5rem] flex-col items-center gap-2 px-0.5 pt-2.5 pb-2 transition-colors duration-150",
                    isToday && "bg-primary/[0.06]",
                  )}
                  aria-label={`${DAY[i]} ${Number(d.date.slice(8))}.: ${d.dots.length ? d.dots.map((x) => x.title).join(", ") : "nic"}`}
                >
                  {isToday && <span className="bg-primary absolute inset-x-0 top-0 h-0.5" aria-hidden />}
                  <span
                    className={cn(
                      "font-display num text-xs leading-none font-semibold tracking-[0.04em] uppercase",
                      isToday ? "text-primary" : past ? "text-muted-foreground" : "text-foreground/80",
                    )}
                  >
                    {DAY[i]} <span className="font-medium">{Number(d.date.slice(8))}</span>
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
        {showMobility && (
          <ol className="grid grid-cols-7 border-t border-dashed pt-2" aria-label="Mobilita po dnech">
            {mobility.days.map((d, i) => (
              <li key={d.date} className="flex justify-center">
                <span
                  className={cn(
                    "h-1.5 w-[70%] rounded-xs",
                    d.done ? "bg-success" : d.planned ? "border-muted-foreground/60 border border-dashed" : "bg-border/60",
                  )}
                  title={`${DAY[i]}: mobilita ${d.done ? "odcvičena" : d.planned ? "naplánována" : "nic"}`}
                />
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-4 pt-1 sm:grid-cols-4">
        <Readout
          label="Splněno z plánu"
          value={plans.total ? `${plans.done}/${plans.total}` : "–"}
          sub={plans.partial ? `+ ${plans.partial} částečně` : undefined}
        />
        {hasRun && <Readout label="Běh" value={`${km(totals.runKm)} km`} sub={week.plannedRunKm ? `z ${km(week.plannedRunKm)}` : undefined} />}
        {hasRuck && <Readout label="Rucking" value={`${km(totals.ruckKm)} km`} sub={totals.ruckKgKm ? `${Math.round(totals.ruckKgKm)} kg·km` : undefined} />}
        <Readout label="Čas tréninku" value={totals.seconds ? hours(totals.seconds) : "–"} sub={totals.workouts ? `${totals.workouts}×` : undefined} />
        {showMobility && (
          <Readout
            label="Mobilita"
            value={`${mobility.done}/${mobility.target}`}
            sub="dní"
            tone={mobility.done >= mobility.target ? "success" : undefined}
          />
        )}
      </div>
      {plans.skipped > 0 && (
        <p className="text-destructive text-sm">
          Vynecháno: {plans.skipped} {plans.skipped === 1 ? "trénink" : plans.skipped < 5 ? "tréninky" : "tréninků"}
        </p>
      )}
      <p className="text-muted-foreground text-xs">
        Plný kruh splněno, obrys naplánováno, červený obrys vynecháno, čtvereček navíc.
        {showMobility && ` Spodní stopa: mobilita, cíl ${mobility.target} dní v týdnu (R164).`}
      </p>
    </Section>
  );
}
