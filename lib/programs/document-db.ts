import type { SupabaseClient } from "@supabase/supabase-js";
import type { Alternative, Exercise, Gate, Phase, ProgramMeta, ProgramTest, Session, Source, Week } from "./types";
import type { WorkoutItem } from "./workout";

export type ProgramDocument = {
  programId: string;
  versionNo: number;
  meta: Omit<ProgramMeta, "program_id">;
  phases: Phase[];
  weeks: Week[];
  sessions: Session[];
  items: (WorkoutItem & { session_id: string })[];
  exercises: Exercise[];
  alternatives: Alternative[];
  tests: ProgramTest[];
  gates: Gate[];
  sources: Source[];
};

const PAGE = 1000; // PostgREST returns at most 1000 rows per request

async function fetchAll<T>(
  supabase: SupabaseClient,
  table: string,
  columns: string,
  versionId: string,
  order: string[],
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    let q = supabase.from(table).select(columns).eq("version_id", versionId);
    for (const o of order) q = q.order(o);
    const { data, error } = await q.range(from, from + PAGE - 1);
    if (error) throw new Error(`${table}: ${error.message}`);
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < PAGE) return out;
  }
}

/** The whole active version of a program, for the document view and print. Null when there is none. */
export async function loadProgramDocument(supabase: SupabaseClient, programId: string): Promise<ProgramDocument | null> {
  const { data: program } = await supabase.from("programs").select("id, active_version_id").eq("id", programId).maybeSingle();
  if (!program?.active_version_id) return null;
  const v = program.active_version_id as string;
  const { data: version } = await supabase
    .from("program_versions")
    .select("version_no, schema_version, title, start_date, target_date, version_note")
    .eq("id", v)
    .single();
  if (!version) return null;

  const [phases, weeks, sessions, items, exercises, alts, tests, gates, sources] = await Promise.all([
    fetchAll<Phase>(supabase, "program_phases", "phase_id, name, week_from, week_to, goal, notes", v, ["week_from"]),
    fetchAll<Week>(supabase, "program_weeks", "week_no, start_date, phase_id, type, focus, ruck_plan, notes", v, ["week_no"]),
    fetchAll<Session>(supabase, "program_sessions", "session_id, week_no, day, date, kind, title, duration_min, gate_required, notes", v, ["date", "session_id"]),
    fetchAll<WorkoutItem & { session_id: string }>(
      supabase,
      "program_session_items",
      "session_id, item_order, block, superset, exercise_id, sets, reps, load, tempo, rest_s, side, evidence, note",
      v,
      ["session_id", "item_order"],
    ),
    fetchAll<Exercise>(
      supabase,
      "program_exercises",
      "exercise_id, name_cs, name_en, category, equipment, what, purpose, setup, execution, cues, common_errors, knee_notes, regression_id, progression_id, video_url, sources",
      v,
      ["category", "name_cs"],
    ),
    fetchAll<Omit<Alternative, "when"> & { when_text: string | null }>(
      supabase,
      "program_exercise_alternatives",
      "exercise_id, rank, alt_exercise_id, equipment, when_text",
      v,
      ["exercise_id", "rank"],
    ),
    fetchAll<ProgramTest>(
      supabase,
      "program_tests",
      "test_id, name, protocol, unit, better, target_c1, target_c2, target_c3, target_c4, norm_spec_l1, norm_annual",
      v,
      ["test_id"],
    ),
    fetchAll<Gate>(supabase, "program_gates", "gate_id, unlocks, criteria, evidence", v, ["gate_id"]),
    fetchAll<Source>(supabase, "program_sources", "source_id, citation, url, evidence_rating", v, ["source_id"]),
  ]);

  return {
    programId,
    versionNo: version.version_no,
    meta: {
      schema_version: version.schema_version,
      title: version.title,
      start_date: version.start_date,
      target_date: version.target_date,
      version_note: version.version_note,
    },
    phases,
    weeks,
    sessions,
    items,
    exercises,
    alternatives: alts.map(({ when_text, ...a }) => ({ ...a, when: when_text })),
    tests,
    gates,
    sources,
  };
}
