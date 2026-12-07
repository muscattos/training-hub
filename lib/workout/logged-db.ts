import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SessionItem } from "@/lib/sessions/model";
import { groupLoggedSets, tonnage, type LoggedSet, type LoggedWorkout } from "./logged";

type LogRow = {
  id: string;
  date: string;
  title: string | null;
  finished_at: string | null;
  note: string | null;
  items: SessionItem[] | null;
  program_id: string | null;
  version_id: string | null;
  session_id: string | null;
  sets: LoggedSet[];
};

const LOG_COLUMNS =
  "id, date, title, finished_at, note, items, program_id, version_id, session_id, sets:set_logs(item_order, set_no, exercise_id_actual, reps, load_kg, load_text)";

/** Names for program logs (exercise and session titles live in the program tables). */
async function toWorkouts(supabase: SupabaseClient, rows: LogRow[]): Promise<LoggedWorkout[]> {
  const unique = [...new Map(rows.map((r) => [r.id, r])).values()].filter((r) => r.sets?.length);
  const versions = [...new Set(unique.filter((r) => !r.items && r.version_id).map((r) => r.version_id!))];
  const exNames = new Map<string, string>();
  const sessionTitles = new Map<string, string>();
  await Promise.all(
    versions.map(async (v) => {
      const ids = [...new Set(unique.filter((r) => r.version_id === v).flatMap((r) => r.sets.map((s) => s.exercise_id_actual)))];
      const sids = [...new Set(unique.filter((r) => r.version_id === v && r.session_id).map((r) => r.session_id!))];
      const [ex, ss] = await Promise.all([
        supabase.from("program_exercises").select("exercise_id, name_cs").eq("version_id", v).in("exercise_id", ids),
        supabase.from("program_sessions").select("session_id, title").eq("version_id", v).in("session_id", sids),
      ]);
      for (const e of ex.data ?? []) exNames.set(`${v}|${e.exercise_id}`, e.name_cs as string);
      for (const s of ss.data ?? []) sessionTitles.set(`${v}|${s.session_id}`, s.title as string);
    }),
  );
  return unique
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((r) => ({
      id: r.id,
      date: r.date,
      title: r.title ?? sessionTitles.get(`${r.version_id}|${r.session_id}`) ?? "Trénink",
      finished: !!r.finished_at,
      note: r.note,
      lines: groupLoggedSets(r.sets, (order, ex) => r.items?.[order]?.name ?? exNames.get(`${r.version_id}|${ex}`) ?? ex.replace(/^text:/, "")),
      tonnageKg: tonnage(r.sets),
    }));
}

type PlanRef = { id: string; program_version_id?: string | null; program_session_id?: string | null };

async function logsForPlan(supabase: SupabaseClient, plan: PlanRef): Promise<LogRow[]> {
  const queries = [supabase.from("workout_logs").select(LOG_COLUMNS).eq("planned_workout_id", plan.id)];
  if (plan.program_version_id && plan.program_session_id) {
    const { data: v } = await supabase.from("program_versions").select("program_id").eq("id", plan.program_version_id).maybeSingle();
    if (v?.program_id)
      queries.push(supabase.from("workout_logs").select(LOG_COLUMNS).eq("program_id", v.program_id).eq("session_id", plan.program_session_id));
  }
  const results = await Promise.all(queries);
  return results.flatMap((r) => (r.data ?? []) as unknown as LogRow[]);
}

/** What was logged for a calendar entry (its own run, or the program session it stands for). */
export async function loadWorkoutsForPlan(supabase: SupabaseClient, plan: PlanRef): Promise<LoggedWorkout[]> {
  try {
    return await toWorkouts(supabase, await logsForPlan(supabase, plan));
  } catch {
    return [];
  }
}

/**
 * What was logged for a watch activity: through its paired plan, otherwise (strength or other
 * non-GPS activities) any log of the same day, so a session done on another day than planned still shows.
 */
export async function loadWorkoutsForActivity(
  supabase: SupabaseClient,
  a: { planned_workout_id: string | null; localDay: string; gymLike: boolean },
): Promise<LoggedWorkout[]> {
  try {
    let rows: LogRow[] = [];
    if (a.planned_workout_id) {
      const { data: plan } = await supabase
        .from("planned_workouts")
        .select("id, program_version_id, program_session_id")
        .eq("id", a.planned_workout_id)
        .maybeSingle();
      if (plan) rows = await logsForPlan(supabase, plan as PlanRef);
    }
    if (!rows.length && a.gymLike) {
      const { data } = await supabase.from("workout_logs").select(LOG_COLUMNS).eq("date", a.localDay);
      rows = (data ?? []) as unknown as LogRow[];
    }
    return await toWorkouts(supabase, rows);
  } catch {
    return [];
  }
}
