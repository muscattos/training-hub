import Link from "next/link";
import { ArrowRight, CalendarDays, ClipboardCheck, Play } from "lucide-react";
import { ReadinessReadout } from "@/components/checkin/readiness-card";
import { AlertList, TrendLine, WeekBars } from "@/components/checkin/readiness-view";
import { ShiftLine } from "@/components/calendar/shift-line";
import { StatusMark } from "@/components/today/status-mark";
import { Button } from "@/components/ui/button";
import { categoryColor, categoryLabel } from "@/lib/calendar/category";
import type { ReadinessSnapshot } from "@/lib/checkin/queries";
import { formatDistance, formatDuration } from "@/lib/format";
import { planAction, type TodayPlan } from "@/lib/today/plan";
import type { Shift } from "@/lib/work-calendar/ics";
import { cn } from "@/lib/utils";

function summary(p: TodayPlan): string {
  const parts: string[] = [];
  if (p.planned_distance_m) parts.push(formatDistance(p.planned_distance_m));
  if (p.planned_duration_s) parts.push(formatDuration(p.planned_duration_s));
  return parts.join(" · ");
}

/** Square sport marker: the category colour, never a bar down the side of a box. */
function SportMark({ sport, className }: { sport: string; className?: string }) {
  return <span className={cn("size-2.5 shrink-0 rounded-xs", className)} style={{ background: categoryColor(sport) }} aria-hidden />;
}

function TaskRow({ plan, lead }: { plan: TodayPlan; lead: boolean }) {
  const action = planAction(plan);
  const meta =
    plan.workout === "started" ? (
      <span className="text-warning font-medium">Rozcvičeno, série jsou uložené</span>
    ) : plan.workout === "finished" ? (
      <span className="text-success font-medium">Odcvičeno</span>
    ) : (
      <>
        <span>{categoryLabel(plan.sport)}</span>
        {summary(plan) && <span className="num"> · {summary(plan)}</span>}
      </>
    );
  return (
    <li className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
      <SportMark sport={plan.sport} className="mt-1.5 self-start" />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={cn("flex items-center gap-1.5 font-semibold", lead ? "text-lg leading-snug" : "text-base")}>
          <StatusMark status={plan.status} />
          <span className="min-w-0 break-words">{plan.title}</span>
        </span>
        <span className="text-muted-foreground text-xs">{meta}</span>
        {lead && plan.description && plan.workout === "none" && (
          <span className="text-muted-foreground mt-1 line-clamp-2 text-sm">{plan.description}</span>
        )}
      </div>
      <Button asChild size={lead ? "default" : "sm"} variant={lead && plan.workout !== "finished" ? "default" : "outline"} className="shrink-0">
        <Link href={action.href}>
          {action.workout ? <Play /> : <CalendarDays />}
          {action.label}
        </Link>
      </Button>
    </li>
  );
}

/**
 * The morning briefing, the one focal block of "Dnes": how ready the body is and what today asks for,
 * with the action to start it. Readiness and plan sit together because they answer one question.
 */
export function TodayBriefing({
  snapshot,
  today,
  tomorrow,
  checkinHref,
  shiftsToday = [],
  shiftsTomorrow = [],
}: {
  snapshot: ReadinessSnapshot;
  today: TodayPlan[];
  tomorrow: TodayPlan[];
  checkinHref: string;
  /** Work shifts from the user's Google Calendar (none when not connected). */
  shiftsToday?: Shift[];
  shiftsTomorrow?: Shift[];
}) {
  const day = snapshot.ready ? snapshot.day : null;
  const alerts = snapshot.ready && day ? snapshot.alerts.slice(0, 2) : [];
  // The first workout still to do leads; finished ones follow it.
  const ordered = [...today].sort((a, b) => Number(a.workout === "finished") - Number(b.workout === "finished"));

  return (
    <section aria-labelledby="briefing-plan" className="bg-card notch grid rounded-lg border lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="flex flex-col gap-4 border-b p-4 sm:p-5 lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between gap-2">
          <h2 className="label-caps">Připravenost</h2>
          {day && (
            <Link href={checkinHref} className="text-muted-foreground hover:text-foreground -my-2 flex min-h-10 items-center gap-1 text-xs transition-colors duration-150">
              Detail <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          )}
        </div>
        {day ? (
          <>
            <ReadinessReadout day={day} />
            <AlertList alerts={alerts} />
            {snapshot.ready && snapshot.series.length > 0 && (
              <div className="mt-auto hidden flex-col gap-1.5 lg:flex">
                <WeekBars trend={snapshot.trend} height={40} />
                <TrendLine trend={snapshot.trend} />
              </div>
            )}
          </>
        ) : snapshot.ready ? (
          <div className="flex flex-1 flex-col justify-center gap-3">
            <p className="text-sm">Dnešní check-in ještě chybí. Zabere 20 vteřin a řekne, jak dnes zatížit.</p>
            <Button asChild className="self-start">
              <Link href={checkinHref}>
                <ClipboardCheck /> Vyplnit check-in
              </Link>
            </Button>
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">Check-in zatím není k dispozici.</p>
        )}
      </div>

      <div className="flex flex-col gap-4 p-4 sm:p-5">
        <h2 id="briefing-plan" className="label-caps">
          Úkol na dnes
        </h2>
        <ShiftLine shifts={shiftsToday} className="-mt-2" />
        {ordered.length > 0 ? (
          <ul className="divide-y">
            {ordered.map((p, i) => (
              <TaskRow key={p.id} plan={p} lead={i === 0} />
            ))}
          </ul>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-muted-foreground text-sm">Dnes nic naplánováno. Vyber jednotku, nebo si dej volno.</p>
            <Button asChild size="sm" variant="outline">
              <Link href="/sessions">Vybrat jednotku</Link>
            </Button>
          </div>
        )}
        {(tomorrow.length > 0 || shiftsTomorrow.length > 0) && (
          <div className="mt-auto flex flex-col gap-1.5 border-t border-dashed pt-3">
            <h3 className="label-caps">Zítra</h3>
            <ShiftLine shifts={shiftsTomorrow} />
            <ul className="flex flex-col gap-1 text-sm">
              {tomorrow.map((p) => (
                <li key={p.id} className="flex min-w-0 items-center gap-2">
                  <SportMark sport={p.sport} />
                  <span className="truncate">{p.title}</span>
                  {summary(p) && <span className="text-muted-foreground num shrink-0 text-xs">{summary(p)}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
