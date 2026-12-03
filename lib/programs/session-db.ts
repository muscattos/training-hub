import type { SupabaseClient } from "@supabase/supabase-js";
import type { Alternative, Exercise, Gate, Phase, Session, Week } from "./types";
import type { WorkoutItem } from "./workout";
import { loadLastTimes } from "@/lib/workout/last-time-db";
import type { LastTime } from "@/lib/workout/progression";

export type SetLog = {
  item_order: number;
  set_no: number;
  exercise_id_actual: string;
  reps: number | null;
  load_kg: number | null;
  load_text: string | null;
  rir: number | null;
};

export type WorkoutLog = {
  id: string;
  date: string;
  finished_at: string | null;
  note: string | null;
  sets: SetLog[];
};

export type SessionView = {
  programId: string;
  programTitle: string;
  versionId: string;
  session: Session;
  week: Week | null;
  phase: Phase | null;
  items: WorkoutItem[];
  exercises: Record<string, Exercise>;
  alternatives: Record<string, (Alternative & { name: string })[]>;
  gate: Gate | null;
  achievedGates: string[];
  log: WorkoutLog | null;
  /** "Last time" per exercise id (planned ones and their alternatives), from any earlier workout. */
  last: Record<string, LastTime>;
};

export type UpcomingSession = Pick<Session, "session_id" | "date" | "day" | "kind" | "title" | "duration_min" | "gate_required"> & {
  programId: string;
  logged: "none" | "started" | "finished";
};

/** Active version of every program, with titles. */
export async function activePrograms(supabase: SupabaseClient) {
  const { data, error } = await supabase.from("programs").select("id, title, active_version_id").not("active_version_id", "is", null);
  if (error) throw new Error(error.message);
  return (data ?? []) as { id: string; title: string; active_version_id: string }[];
}

/** Sessions of the active versions between two days (inclusive), with whether a log exists. */
export async function loadSessionsBetween(supabase: SupabaseClient, from: string, to: string): Promise<UpcomingSession[]> {
  const programs = await activePrograms(supabase);
  if (!programs.length) return [];
  const byVersion = new Map(programs.map((p) => [p.active_version_id, p.id]));
  const { data, error } = await supabase
    .from("program_sessions")
    .select("version_id, session_id, date, day, kind, title, duration_min, gate_required")
    .in("version_id", [...byVersion.keys()])
    .gte("date", from)
    .lte("date", to)
    .order("date")
    .order("session_id");
  if (error) throw new Error(error.message);
  const sessions = data ?? [];
  const { data: logs } = await supabase
    .from("workout_logs")
    .select("program_id, session_id, finished_at")
    .in("session_id", sessions.map((s) => s.session_id));
  const state = new Map<string, "started" | "finished">();
  for (const l of logs ?? []) {
    const k = `${l.program_id}|${l.session_id}`;
    if (l.finished_at) state.set(k, "finished");
    else if (!state.has(k)) state.set(k, "started");
  }
  return sessions.map(({ version_id, ...s }) => {
    const programId = byVersion.get(version_id)!;
    return { ...s, programId, logged: state.get(`${programId}|${s.session_id}`) ?? "none" } as UpcomingSession;
  });
}

/** Everything the workout screen needs for one session of the active version. Null when not found. */
export async function loadSessionView(
  supabase: SupabaseClient,
  programId: string,
  sessionId: string,
): Promise<SessionView | null> {
  const { data: program } = await supabase.from("programs").select("id, title, active_version_id").eq("id", programId).maybeSingle();
  if (!program?.active_version_id) return null;
  const v = program.active_version_id as string;

  const { data: session } = await supabase
    .from("program_sessions")
    .select("session_id, week_no, day, date, kind, title, duration_min, gate_required, notes")
    .eq("version_id", v)
    .eq("session_id", sessionId)
    .maybeSingle();
  if (!session) return null;

  const [weekRes, itemsRes, gatesRes, statusRes, logRes] = await Promise.all([
    supabase.from("program_weeks").select("week_no, start_date, phase_id, type, focus, ruck_plan, notes").eq("version_id", v).eq("week_no", session.week_no).maybeSingle(),
    supabase
      .from("program_session_items")
      .select("item_order, block, superset, exercise_id, sets, reps, load, tempo, rest_s, side, evidence, note")
      .eq("version_id", v)
      .eq("session_id", sessionId)
      .order("item_order"),
    session.gate_required
      ? supabase.from("program_gates").select("gate_id, unlocks, criteria, evidence").eq("version_id", v).eq("gate_id", session.gate_required).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("gate_status").select("gate_id").eq("program_id", programId),
    supabase
      .from("workout_logs")
      .select("id, date, finished_at, note, sets:set_logs(item_order, set_no, exercise_id_actual, reps, load_kg, load_text, rir)")
      .eq("program_id", programId)
      .eq("session_id", sessionId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  const week = (weekRes.data as Week | null) ?? null;
  const items = (itemsRes.data ?? []) as WorkoutItem[];

  let phase: Phase | null = null;
  if (week) {
    const { data } = await supabase
      .from("program_phases")
      .select("phase_id, name, week_from, week_to, goal, notes")
      .eq("version_id", v)
      .eq("phase_id", week.phase_id)
      .maybeSingle();
    phase = (data as Phase | null) ?? null;
  }

  const used = [...new Set(items.map((i) => i.exercise_id))];
  const { data: alts } = used.length
    ? await supabase
        .from("program_exercise_alternatives")
        .select("exercise_id, rank, alt_exercise_id, equipment, when_text")
        .eq("version_id", v)
        .in("exercise_id", used)
        .order("rank")
    : { data: [] };
  const alternativesRaw = (alts ?? []).map(({ when_text, ...a }) => ({ ...a, when: when_text })) as Alternative[];

  const wanted = new Set([...used, ...alternativesRaw.map((a) => a.alt_exercise_id)]);
  const { data: exRows } = await supabase
    .from("program_exercises")
    .select("exercise_id, name_cs, name_en, category, equipment, what, purpose, setup, execution, cues, common_errors, knee_notes, regression_id, progression_id, video_url, sources")
    .eq("version_id", v)
    .in("exercise_id", [...wanted]);
  const exercises: Record<string, Exercise> = {};
  for (const e of (exRows ?? []) as Exercise[]) exercises[e.exercise_id] = e;

  // Names of regressions/progressions mentioned in the details.
  const refs = Object.values(exercises)
    .flatMap((e) => [e.regression_id, e.progression_id])
    .filter((x): x is string => !!x && !exercises[x]);
  if (refs.length) {
    const { data } = await supabase
      .from("program_exercises")
      .select("exercise_id, name_cs, name_en, category, equipment, what, purpose, setup, execution, cues, common_errors, knee_notes, regression_id, progression_id, video_url, sources")
      .eq("version_id", v)
      .in("exercise_id", [...new Set(refs)]);
    for (const e of (data ?? []) as Exercise[]) exercises[e.exercise_id] = e;
  }

  const log = (logRes.data as WorkoutLog | null) ?? null;
  const last = await loadLastTimes(supabase, [...wanted], log?.id ?? null);

  const alternatives: SessionView["alternatives"] = {};
  for (const a of alternativesRaw)
    (alternatives[a.exercise_id] ??= []).push({ ...a, name: exercises[a.alt_exercise_id]?.name_cs ?? a.alt_exercise_id });

  return {
    programId,
    programTitle: program.title as string,
    versionId: v,
    session: session as Session,
    week,
    phase,
    items,
    exercises,
    alternatives,
    gate: (gatesRes.data as Gate | null) ?? null,
    achievedGates: ((statusRes.data ?? []) as { gate_id: string }[]).map((g) => g.gate_id),
    log,
    last,
  };
}
