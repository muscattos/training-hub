import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays } from "@/lib/calendar/dates";
import { pages } from "@/lib/programs/library-db";
import type { LoggedSet } from "@/lib/programs/progress";

export type StrengthSet = LoggedSet & { log_id: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Row = {
  workout_log_id: string;
  exercise_id_actual: string;
  reps: number | string | null;
  load_kg: number | string | null;
  workout_logs: { date: string } | { date: string }[];
};

/** Every logged set of the last `days` days, from program sessions and own sessions alike. */
export async function loadStrengthSets(supabase: SupabaseClient, today: string, days = 365): Promise<StrengthSet[]> {
  const from = addDays(today, -days);
  const rows = await pages<Row>((f, t) =>
    supabase
      .from("set_logs")
      .select("workout_log_id, exercise_id_actual, reps, load_kg, workout_logs!inner(date)")
      .gte("workout_logs.date", from)
      .order("id")
      .range(f, t) as never,
  );
  const num = (v: number | string | null) => (v == null ? null : Number(v));
  return rows.map((r) => ({
    log_id: r.workout_log_id,
    exercise_id: r.exercise_id_actual,
    date: (Array.isArray(r.workout_logs) ? r.workout_logs[0] : r.workout_logs).date,
    reps: num(r.reps),
    load_kg: num(r.load_kg),
  }));
}

/**
 * Display names for exercise keys. Keys are a library exercise (uuid), a program exercise (its id from the
 * xlsx) or free text from the session editor ("text:<name>").
 */
export async function exerciseNames(supabase: SupabaseClient, keys: string[]): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  const library = keys.filter((k) => UUID.test(k));
  const program = keys.filter((k) => !UUID.test(k) && !k.startsWith("text:"));
  for (const k of keys) if (k.startsWith("text:")) names.set(k, k.slice(5));
  const [lib, prog] = await Promise.all([
    library.length ? supabase.from("exercises").select("id, name").in("id", library) : null,
    program.length ? supabase.from("program_exercises").select("exercise_id, name_cs").in("exercise_id", program) : null,
  ]);
  for (const r of lib?.data ?? []) names.set(r.id as string, r.name as string);
  for (const r of prog?.data ?? []) names.set(r.exercise_id as string, r.name_cs as string);
  return names;
}
