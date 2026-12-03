import type { SupabaseClient } from "@supabase/supabase-js";
import type { SessionItem } from "./model";
import { lastPerformance, type LastTime, type PastSet } from "./run";

export type RunSetLog = { item_order: number; set_no: number; reps: number | null; load_kg: number | null; load_text: string | null };
export type RunLog = { id: string; date: string; finished_at: string | null; note: string | null; sets: RunSetLog[] };

/** Everything the run screen needs. Exactly one of templateId / plannedId points at the source. */
export type RunContext = {
  title: string;
  date: string;
  items: SessionItem[];
  templateId: string | null;
  plannedId: string | null;
  log: RunLog | null;
  last: Record<string, LastTime>;
};

const LOG_COLUMNS = "id, date, finished_at, note, sets:set_logs(item_order, set_no, reps, load_kg, load_text)";

/** Key under which a line's sets are stored: the exercise uuid, or the name for free-text lines. */
export const itemKey = (it: Pick<SessionItem, "exercise_id" | "name">) => it.exercise_id ?? `text:${it.name}`;

async function lastTimes(supabase: SupabaseClient, items: SessionItem[], currentLogId: string | null) {
  const keys = [...new Set(items.map(itemKey))];
  if (!keys.length) return {};
  const { data } = await supabase
    .from("set_logs")
    .select("exercise_id_actual, reps, load_kg, workout_log_id, workout_logs!inner(date)")
    .in("exercise_id_actual", keys)
    .order("done_at", { ascending: false })
    .limit(400);
  const rows: PastSet[] = ((data ?? []) as unknown as { exercise_id_actual: string; reps: number | null; load_kg: number | null; workout_log_id: string; workout_logs: { date: string } }[]).map((r) => ({
    exercise_id: r.exercise_id_actual,
    date: r.workout_logs.date,
    log_id: r.workout_log_id,
    reps: r.reps === null ? null : Number(r.reps),
    load_kg: r.load_kg === null ? null : Number(r.load_kg),
  }));
  return lastPerformance(rows, currentLogId);
}

/** Run a template directly ("Odcvičit teď"): continue today's log of this template if there is one. */
export async function loadTemplateRun(supabase: SupabaseClient, templateId: string, today: string): Promise<RunContext | null> {
  const { data: t } = await supabase.from("session_templates").select("id, title, items").eq("id", templateId).maybeSingle();
  if (!t) return null;
  const { data: log } = await supabase
    .from("workout_logs")
    .select(LOG_COLUMNS)
    .eq("session_template_id", templateId)
    .is("planned_workout_id", null)
    .eq("date", today)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const items = t.items as SessionItem[];
  const runLog = (log as RunLog | null) ?? null;
  return { title: t.title, date: today, items, templateId, plannedId: null, log: runLog, last: await lastTimes(supabase, items, runLog?.id ?? null) };
}

/** Run a session that was put into the calendar (its own copy of the items). */
export async function loadPlannedRun(supabase: SupabaseClient, plannedId: string): Promise<RunContext | null> {
  const { data: p } = await supabase
    .from("planned_workouts")
    .select("id, date, title, session_items, session_template_id")
    .eq("id", plannedId)
    .maybeSingle();
  if (!p?.session_items) return null;
  const { data: log } = await supabase
    .from("workout_logs")
    .select(LOG_COLUMNS)
    .eq("planned_workout_id", plannedId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const items = p.session_items as SessionItem[];
  const runLog = (log as RunLog | null) ?? null;
  return {
    title: p.title,
    date: p.date,
    items,
    templateId: p.session_template_id,
    plannedId,
    log: runLog,
    last: await lastTimes(supabase, items, runLog?.id ?? null),
  };
}

export type PlannedSession = { id: string; date: string; title: string; description: string | null; session_items: SessionItem[]; session_template_id: string | null; status: string };

export async function loadPlannedSession(supabase: SupabaseClient, plannedId: string): Promise<PlannedSession | null> {
  if (!/^[0-9a-f-]{36}$/i.test(plannedId)) return null;
  const { data } = await supabase
    .from("planned_workouts")
    .select("id, date, title, description, session_items, session_template_id, status")
    .eq("id", plannedId)
    .maybeSingle();
  return data?.session_items ? (data as PlannedSession) : null;
}
