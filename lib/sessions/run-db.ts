import type { SupabaseClient } from "@supabase/supabase-js";
import "server-only";
import { itemKey, type SessionItem } from "./model";
import { loadLastTimes } from "@/lib/workout/last-time-db";
import { EXERCISE_COLUMNS } from "@/lib/exercises/db";
import type { ExerciseRow } from "@/lib/exercises/types";
import type { LastTime } from "@/lib/workout/progression";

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
  /** Library exercises used in the run, for the description sheet (no page change mid-workout). */
  exercises: Record<string, ExerciseRow>;
};

const LOG_COLUMNS = "id, date, finished_at, note, sets:set_logs(item_order, set_no, reps, load_kg, load_text)";


function lastTimes(supabase: SupabaseClient, items: SessionItem[], currentLogId: string | null) {
  return loadLastTimes(supabase, items.map(itemKey), currentLogId);
}

async function runExercises(supabase: SupabaseClient, items: SessionItem[]): Promise<Record<string, ExerciseRow>> {
  const ids = [...new Set(items.map((i) => i.exercise_id).filter((x): x is string => !!x))];
  if (!ids.length) return {};
  const { data } = await supabase.from("exercises").select(EXERCISE_COLUMNS).in("id", ids);
  return Object.fromEntries(((data ?? []) as ExerciseRow[]).map((e) => [e.id, e]));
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
  const [last, exercises] = await Promise.all([lastTimes(supabase, items, runLog?.id ?? null), runExercises(supabase, items)]);
  return { title: t.title, date: today, items, templateId, plannedId: null, log: runLog, last, exercises };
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
  const [last, exercises] = await Promise.all([lastTimes(supabase, items, runLog?.id ?? null), runExercises(supabase, items)]);
  return {
    title: p.title,
    date: p.date,
    items,
    templateId: p.session_template_id,
    plannedId,
    log: runLog,
    last,
    exercises,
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
