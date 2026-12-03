import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { lastPerformance, type LastTime, type PastSet } from "./progression";

type Row = { exercise_id_actual: string; reps: number | null; load_kg: number | null; workout_log_id: string; workout_logs: { date: string } | { date: string }[] };

/**
 * "Last time" for each exercise key, from any workout (program or own session), ignoring the log
 * that is being filled in right now.
 */
export async function loadLastTimes(supabase: SupabaseClient, keys: string[], currentLogId: string | null): Promise<Record<string, LastTime>> {
  const unique = [...new Set(keys)];
  if (!unique.length) return {};
  const { data } = await supabase
    .from("set_logs")
    .select("exercise_id_actual, reps, load_kg, workout_log_id, workout_logs!inner(date)")
    .in("exercise_id_actual", unique)
    .order("done_at", { ascending: false })
    .limit(400);
  const rows: PastSet[] = ((data ?? []) as unknown as Row[]).map((r) => ({
    exercise_id: r.exercise_id_actual,
    date: (Array.isArray(r.workout_logs) ? r.workout_logs[0] : r.workout_logs).date,
    log_id: r.workout_log_id,
    reps: r.reps === null ? null : Number(r.reps),
    load_kg: r.load_kg === null ? null : Number(r.load_kg),
  }));
  return lastPerformance(rows, currentLogId);
}
