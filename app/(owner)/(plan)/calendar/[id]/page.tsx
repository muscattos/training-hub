import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, ChevronRight, Pencil, Play } from "lucide-react";
import { PlanningButton } from "@/components/calendar/planning-button";
import { ShiftLine } from "@/components/calendar/shift-line";
import { StructureView } from "@/components/calendar/structure-view";
import { SessionView } from "@/components/sessions/session-view";
import { Button } from "@/components/ui/button";
import { LoggedWorkouts } from "@/components/workout/logged-workouts";
import { activityLabel } from "@/lib/activities/activity-type";
import { sportLabel } from "@/lib/activities/sports";
import { activityCategory, categoryColor, categoryLabel } from "@/lib/calendar/category";
import type { CalendarPlan } from "@/lib/calendar/events";
import { formatDistance, formatDuration, formatLocalDateTime } from "@/lib/format";
import { pragueToday } from "@/lib/overview/queries";
import { planStatus, type PlanStatus } from "@/lib/plan/pairing";
import type { SessionItem, SessionRow } from "@/lib/sessions/model";
import { loadProgramSessionCopy } from "@/lib/sessions/program-db";
import { createClient } from "@/lib/supabase/server";
import { loadWorkoutsForPlan } from "@/lib/workout/logged-db";
import { addDays } from "@/lib/calendar/dates";
import { loadShifts } from "@/lib/work-calendar/db";
import { shiftsOn } from "@/lib/work-calendar/ics";

const STATUS_TEXT: Record<PlanStatus, string> = { planned: "naplánováno", done: "splněno", partial: "částečně splněno", skipped: "vynecháno" };
const STATUS_TONE: Record<PlanStatus, string> = {
  planned: "bg-secondary",
  done: "bg-success/15 text-success",
  partial: "bg-warning/15 text-warning",
  skipped: "bg-muted text-muted-foreground",
};

type PlanRow = CalendarPlan & {
  source: string;
  session_items: SessionItem[] | null;
  session_template_id: string | null;
  program_version_id: string | null;
  program_session_id: string | null;
};

type LinkedActivity = {
  id: string;
  name: string | null;
  sport: string;
  sub_sport: string | null;
  activity_type: string | null;
  start_time: string;
  timezone: string | null;
  elapsed_s: number | null;
  distance_m: number | null;
};

const asSession = (p: { id: string; title: string; description: string | null; items: SessionItem[] }): SessionRow => ({
  id: p.id,
  owner_id: "",
  forked_from: null,
  created_at: "",
  updated_at: "",
  kind: "strength",
  duration_min: null,
  visibility: "private",
  title: p.title,
  description: p.description,
  items: p.items,
});

/**
 * A calendar entry opened from the calendar: the training itself first (exercises or plan, what was
 * done, the paired watch activity), with "Plánování" for moving or editing the entry.
 */
export default async function PlannedTrainingPage({ params }: PageProps<"/calendar/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const [{ data }, { data: acts }] = await Promise.all([
    supabase
      .from("planned_workouts")
      .select(
        "id, date, sport, title, description, planned_duration_s, planned_distance_m, target_zone, structure, status, source, session_items, session_template_id, program_version_id, program_session_id",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("activities")
      .select("id, name, sport, sub_sport, activity_type, start_time, timezone, elapsed_s, distance_m")
      .eq("planned_workout_id", id)
      .order("start_time"),
  ]);
  if (!data) notFound();
  const plan = data as PlanRow;
  const linked = (acts ?? []) as LinkedActivity[];
  const status = planStatus(plan, linked, pragueToday());

  let programId: string | null = null;
  if (plan.source === "program" && plan.program_version_id) {
    const { data: v } = await supabase.from("program_versions").select("program_id").eq("id", plan.program_version_id).maybeSingle();
    programId = (v?.program_id as string | undefined) ?? null;
  }
  const [programCopy, logged, work] = await Promise.all([
    programId && plan.program_session_id ? loadProgramSessionCopy(supabase, programId, plan.program_session_id) : Promise.resolve(null),
    loadWorkoutsForPlan(supabase, plan),
    loadShifts(supabase, plan.date, addDays(plan.date, 1)),
  ]);

  const isSession = plan.source === "template" && !!plan.session_items;
  const items = isSession ? plan.session_items! : (programCopy?.items ?? null);
  const runHref = isSession
    ? `/sessions/planned/${plan.id}/run`
    : programId && plan.program_session_id
      ? `/programs/${encodeURIComponent(programId)}/session/${encodeURIComponent(plan.program_session_id)}`
      : null;
  const dateText = new Date(`${plan.date}T12:00:00Z`).toLocaleDateString("cs-CZ", { weekday: "long", day: "numeric", month: "long" });
  const facts = [
    categoryLabel(plan.sport),
    plan.planned_duration_s ? formatDuration(plan.planned_duration_s) : null,
    plan.planned_distance_m ? formatDistance(plan.planned_distance_m) : null,
    plan.target_zone ? `zóna ${plan.target_zone}` : null,
  ].filter(Boolean);
  // Plan without exercises (run, ruck, imported plan): title and details are shown here.
  const planCalendarEntry = { ...plan, status, linked_activity_ids: linked.map((a) => a.id) };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5">
      <Link href={`/calendar?date=${plan.date}`} className="text-muted-foreground flex w-fit items-center gap-1 text-sm">
        <CalendarDays className="size-4" /> Kalendář
      </Link>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-primary font-medium first-letter:uppercase">{dateText}</span>
        <span className={`rounded-sm px-2 py-0.5 text-xs font-medium ${STATUS_TONE[status]}`}>{STATUS_TEXT[status]}</span>
        {plan.source === "program" && programCopy && <span className="text-muted-foreground text-xs">· {programCopy.programTitle}</span>}
      </div>
      <ShiftLine shifts={shiftsOn(work.shifts, plan.date)} className="-mt-3" />

      {items ? (
        <SessionView session={asSession({ id: plan.id, title: plan.title, description: plan.description, items })} hideKind />
      ) : (
        <div className="flex flex-col gap-2">
          <h1 className="page-title break-words">{plan.title}</h1>
          <p className="text-muted-foreground text-sm">{facts.join(" · ")}</p>
          {plan.description && <p className="text-sm leading-relaxed whitespace-pre-line">{plan.description}</p>}
          {plan.structure?.steps ? (
            <StructureView steps={plan.structure.steps} />
          ) : plan.structure?.text ? (
            <p className="text-muted-foreground text-sm">{plan.structure.text}</p>
          ) : null}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {runHref && (
          <Button asChild>
            <Link href={runHref}>
              <Play /> {logged.length ? "Pokračovat / zobrazit zápis" : "Odcvičit"}
            </Link>
          </Button>
        )}
        {isSession && (
          <Button asChild variant="outline">
            <Link href={`/sessions/planned/${plan.id}/edit`}>
              <Pencil /> Upravit cviky
            </Link>
          </Button>
        )}
        <PlanningButton plan={planCalendarEntry} />
      </div>

      <LoggedWorkouts workouts={logged} />

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold">Aktivita z hodinek</h2>
        {linked.length ? (
          <ul className="flex flex-col gap-2">
            {linked.map((a) => (
              <li key={a.id}>
                <Link href={`/activity/${a.id}`} className="bg-card hover:border-primary/50 flex items-center gap-3 rounded-lg border p-3 transition-colors">
                  <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: categoryColor(activityCategory(a)) }} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-medium break-words">{a.name || activityLabel(a, sportLabel)}</span>
                    <span className="text-muted-foreground text-xs">
                      {formatLocalDateTime(a.start_time, a.timezone)}
                      {a.elapsed_s ? ` · ${formatDuration(a.elapsed_s)}` : ""}
                      {a.distance_m ? ` · ${formatDistance(a.distance_m)}` : ""}
                    </span>
                  </span>
                  <ChevronRight className="text-muted-foreground size-4" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground text-sm">
            Zatím žádná. Záznam z hodinek ze stejného dne a podobného sportu se spáruje sám po synchronizaci. Jinak ho spáruješ ručně v detailu
            aktivity.
          </p>
        )}
      </section>
    </div>
  );
}
