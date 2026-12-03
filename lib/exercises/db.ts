import type { SupabaseClient } from "@supabase/supabase-js";
import { isMissingTable } from "@/lib/programs/db";
import type { ExerciseInput, ExerciseRow } from "./types";

export const EXERCISE_COLUMNS =
  "id, owner_id, slug, name, name_en, pattern, primary_muscles, secondary_muscles, equipment, level, unilateral, description, setup, steps, cues, common_errors, video_url, visibility, forked_from, created_at, updated_at";

export type LoadResult = { exercises: ExerciseRow[]; error: null } | { exercises: []; error: "missing_table" | string };

/** Every exercise the signed-in user may see (RLS decides: built-in, own and public). */
export async function loadExercises(supabase: SupabaseClient): Promise<LoadResult> {
  const { data, error } = await supabase.from("exercises").select(EXERCISE_COLUMNS).order("name").limit(5000);
  if (error) return { exercises: [], error: isMissingTable(error.message) ? "missing_table" : error.message };
  return { exercises: (data ?? []) as ExerciseRow[], error: null };
}

export async function loadExercise(supabase: SupabaseClient, id: string): Promise<ExerciseRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await supabase.from("exercises").select(EXERCISE_COLUMNS).eq("id", id).maybeSingle();
  return (data as ExerciseRow | null) ?? null;
}

/** How many times an exercise was copied into someone's library (counts only copies the reader can see for now). */
export async function copyCount(supabase: SupabaseClient, id: string): Promise<number> {
  const { count } = await supabase.from("exercises").select("id", { count: "exact", head: true }).eq("forked_from", id);
  return count ?? 0;
}

/** The fields a copy takes over from the original. The copy starts private. */
export function copyOf(e: ExerciseRow): ExerciseInput & { forked_from: string } {
  return {
    name: e.name,
    name_en: e.name_en,
    pattern: e.pattern,
    primary_muscles: e.primary_muscles,
    secondary_muscles: e.secondary_muscles,
    equipment: e.equipment,
    level: e.level,
    unilateral: e.unilateral,
    description: e.description,
    setup: e.setup,
    steps: e.steps,
    cues: e.cues,
    common_errors: e.common_errors,
    video_url: e.video_url,
    visibility: "private",
    forked_from: e.id,
  };
}
