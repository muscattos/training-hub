import Link from "next/link";
import { CalendarDays, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { categoryColor } from "@/lib/calendar/category";
import { STATUS_ICON } from "@/lib/calendar/events";
import { formatDistance, formatDuration } from "@/lib/format";
import { planAction, type TodayPlan } from "@/lib/today/plan";

function summary(p: TodayPlan): string {
  const parts: string[] = [];
  if (p.planned_distance_m) parts.push(formatDistance(p.planned_distance_m));
  if (p.planned_duration_s) parts.push(formatDuration(p.planned_duration_s));
  return parts.join(" · ");
}

function PlanRow({ plan }: { plan: TodayPlan }) {
  const action = planAction(plan);
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span className="size-2.5 shrink-0 rounded-full" style={{ background: categoryColor(plan.sport) }} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-medium">
          {STATUS_ICON[plan.status]}
          {plan.title}
        </span>
        {plan.workout === "started" ? (
          <span className="text-xs font-medium text-amber-600 dark:text-amber-400">Rozcvičeno, série jsou uložené</span>
        ) : plan.workout === "finished" ? (
          <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">Odcvičeno</span>
        ) : (
          (summary(plan) || plan.description) && (
            <span className="text-muted-foreground truncate text-xs">{summary(plan) || plan.description}</span>
          )
        )}
      </div>
      <Button asChild size="sm" variant={action.workout ? "default" : "outline"}>
        <Link href={action.href}>
          {action.workout ? <Play /> : <CalendarDays />}
          {action.label}
        </Link>
      </Button>
    </li>
  );
}

/** What is planned today (and a peek at tomorrow), from every source, with a button to start it. */
export function TodayPlanCard({ today, tomorrow }: { today: TodayPlan[]; tomorrow: TodayPlan[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Plán na dnes</CardTitle>
        <CardDescription>Běh od trenéra, jednotka programu i vlastní jednotky</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {today.length > 0 ? (
          <ul className="divide-y">
            {today.map((p) => (
              <PlanRow key={p.id} plan={p} />
            ))}
          </ul>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed p-3">
            <p className="text-muted-foreground text-sm">Dnes nic naplánováno.</p>
            <Button asChild size="sm" variant="outline">
              <Link href="/sessions">Vybrat jednotku</Link>
            </Button>
          </div>
        )}
        {tomorrow.length > 0 && (
          <div className="flex flex-col gap-1">
            <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">Zítra</p>
            <ul className="flex flex-col gap-1 text-sm">
              {tomorrow.map((p) => (
                <li key={p.id} className="flex items-center gap-2">
                  <span className="size-2 shrink-0 rounded-full" style={{ background: categoryColor(p.sport) }} />
                  <span className="truncate">{p.title}</span>
                  {summary(p) && <span className="text-muted-foreground shrink-0 text-xs">{summary(p)}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
