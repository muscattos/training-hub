import type { SupabaseClient } from "@supabase/supabase-js";
import type { Exercise } from "./types";
import type { LoggedSet } from "./progress";

const PAGE = 1000;

export async function pages<T>(run: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await run(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if (!data || data.length < PAGE) return out;
  }
}

export type LibraryExercise = Exercise & {
  alternatives: { rank: number; id: string; name: string; equipment: string | null; when: string | null }[];
  evidence: string[]; // tags from the session items that use it
  uses: number; // how many session items use it
};

export type Library = { programId: string; title: string; exercises: LibraryExercise[]; sets: LoggedSet[] };

/** First program with an active version (the app has one program at a time for now). */
export async function activeProgram(supabase: SupabaseClient) {
  const { data } = await supabase
    .from("programs")
    .select("id, title, active_version_id")
    .not("active_version_id", "is", null)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data as { id: string; title: string; active_version_id: string } | null;
}

/** Logged sets of a program with the workout day (for progress charts). */
export async function loadLoggedSets(supabase: SupabaseClient, programId: string): Promise<LoggedSet[]> {
  const rows = await pages<{ reps: number | null; load_kg: number | null; exercise_id_actual: string; workout_logs: { date: string } }>(
    (from, to) =>
      supabase
        .from("set_logs")
        .select("reps, load_kg, exercise_id_actual, workout_logs!inner(date, program_id)")
        .eq("workout_logs.program_id", programId)
        .range(from, to) as never,
  );
  return rows.map((r) => ({
    date: r.workout_logs.date,
    exercise_id: r.exercise_id_actual,
    reps: r.reps === null ? null : Number(r.reps),
    load_kg: r.load_kg === null ? null : Number(r.load_kg),
  }));
}

/** Exercise library of the active version, with alternatives, evidence tags, use counts and logged sets. */
export async function loadLibrary(supabase: SupabaseClient): Promise<Library | null> {
  const program = await activeProgram(supabase);
  if (!program) return null;
  const v = program.active_version_id;
  const [exercises, alts, items, sets] = await Promise.all([
    pages<Exercise>((f, t) =>
      supabase
        .from("program_exercises")
        .select("exercise_id, name_cs, name_en, category, equipment, what, purpose, setup, execution, cues, common_errors, knee_notes, regression_id, progression_id, video_url, sources")
        .eq("version_id", v)
        .order("name_cs")
        .range(f, t) as never,
    ),
    pages<{ exercise_id: string; rank: number; alt_exercise_id: string; equipment: string | null; when_text: string | null }>((f, t) =>
      supabase
        .from("program_exercise_alternatives")
        .select("exercise_id, rank, alt_exercise_id, equipment, when_text")
        .eq("version_id", v)
        .order("rank")
        .range(f, t) as never,
    ),
    pages<{ exercise_id: string; evidence: string | null }>((f, t) =>
      supabase.from("program_session_items").select("exercise_id, evidence").eq("version_id", v).range(f, t) as never,
    ),
    loadLoggedSets(supabase, program.id),
  ]);
  const names = new Map(exercises.map((e) => [e.exercise_id, e.name_cs]));
  const tags = new Map<string, Set<string>>();
  const uses = new Map<string, number>();
  for (const it of items) {
    uses.set(it.exercise_id, (uses.get(it.exercise_id) ?? 0) + 1);
    if (it.evidence) (tags.get(it.exercise_id) ?? tags.set(it.exercise_id, new Set()).get(it.exercise_id)!).add(it.evidence);
  }
  return {
    programId: program.id,
    title: program.title,
    sets,
    exercises: exercises.map((e) => ({
      ...e,
      alternatives: alts
        .filter((a) => a.exercise_id === e.exercise_id)
        .map((a) => ({ rank: a.rank, id: a.alt_exercise_id, name: names.get(a.alt_exercise_id) ?? a.alt_exercise_id, equipment: a.equipment, when: a.when_text })),
      evidence: [...(tags.get(e.exercise_id) ?? [])],
      uses: uses.get(e.exercise_id) ?? 0,
    })),
  };
}
