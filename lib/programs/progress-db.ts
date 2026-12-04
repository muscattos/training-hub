import type { SupabaseClient } from "@supabase/supabase-js";
import { pages, loadLoggedSets } from "./library-db";
import { complianceByWeek, type LoggedSet, type WeekRow } from "./progress";
import type { Gate, ProgramTest } from "./types";

export type TestResult = { id: string; test_id: string; date: string; value: number | null; value_text: string | null; note: string | null; side: "L" | "R" | null };
export type GateRecord = { id: string; gate_id: string; achieved_on: string; note: string | null };

export type ProgressData = {
  programId: string;
  title: string;
  weeks: WeekRow[];
  tests: ProgramTest[];
  results: TestResult[];
  gates: Gate[];
  gateStatus: GateRecord[];
  sets: LoggedSet[];
  names: Record<string, string>;
};

/** Test results with their side. Falls back to rows without sides while the side migration is not applied yet. */
async function loadTestResults(supabase: SupabaseClient, programId: string): Promise<TestResult[]> {
  const load = (cols: string) =>
    pages<TestResult>((f, t) =>
      supabase.from("test_results").select(cols).eq("program_id", programId).order("date").order("created_at").range(f, t) as never,
    );
  try {
    return await load("id, test_id, date, value, value_text, note, side");
  } catch {
    return (await load("id, test_id, date, value, value_text, note")).map((r) => ({ ...r, side: null }));
  }
}

/** Everything the progress page needs for one program's active version. Works with the owner or the share client. */
export async function loadProgress(supabase: SupabaseClient, programId: string, today: string): Promise<ProgressData | null> {
  const { data: program } = await supabase.from("programs").select("id, title, active_version_id").eq("id", programId).maybeSingle();
  if (!program?.active_version_id) return null;
  const v = program.active_version_id as string;

  const [weeks, sessions, items, logs, tests, results, gates, gateStatus, sets, names] = await Promise.all([
    pages<{ week_no: number; start_date: string }>((f, t) =>
      supabase.from("program_weeks").select("week_no, start_date").eq("version_id", v).range(f, t) as never,
    ),
    pages<{ session_id: string; week_no: number; kind: string }>((f, t) =>
      supabase.from("program_sessions").select("session_id, week_no, kind").eq("version_id", v).range(f, t) as never,
    ),
    pages<{ session_id: string; sets: number }>((f, t) =>
      supabase.from("program_session_items").select("session_id, sets").eq("version_id", v).range(f, t) as never,
    ),
    pages<{ session_id: string; finished_at: string | null; sets: { count: number }[] }>((f, t) =>
      supabase.from("workout_logs").select("session_id, finished_at, sets:set_logs(count)").eq("program_id", programId).range(f, t) as never,
    ),
    pages<ProgramTest>((f, t) =>
      supabase
        .from("program_tests")
        .select("test_id, name, protocol, unit, better, target_c1, target_c2, target_c3, target_c4, norm_spec_l1, norm_annual")
        .eq("version_id", v)
        .range(f, t) as never,
    ),
    loadTestResults(supabase, programId),
    pages<Gate>((f, t) => supabase.from("program_gates").select("gate_id, unlocks, criteria, evidence").eq("version_id", v).order("gate_id").range(f, t) as never),
    pages<GateRecord>((f, t) =>
      supabase.from("gate_status").select("id, gate_id, achieved_on, note").eq("program_id", programId).order("achieved_on").range(f, t) as never,
    ),
    loadLoggedSets(supabase, programId),
    pages<{ exercise_id: string; name_cs: string }>((f, t) =>
      supabase.from("program_exercises").select("exercise_id, name_cs").eq("version_id", v).range(f, t) as never,
    ),
  ]);

  const plannedSets = new Map<string, number>();
  for (const it of items) plannedSets.set(it.session_id, (plannedSets.get(it.session_id) ?? 0) + (it.sets ?? 0));
  const num = (x: unknown) => (x === null || x === undefined ? null : Number(x));

  return {
    programId,
    title: program.title as string,
    weeks: complianceByWeek(
      weeks,
      sessions,
      plannedSets,
      logs.map((l) => ({ session_id: l.session_id, finished: !!l.finished_at, sets: l.sets?.[0]?.count ?? 0 })),
      today,
    ),
    tests: tests.map((t) => ({
      ...t,
      target_c1: num(t.target_c1),
      target_c2: num(t.target_c2),
      target_c3: num(t.target_c3),
      target_c4: num(t.target_c4),
      norm_spec_l1: num(t.norm_spec_l1),
      norm_annual: num(t.norm_annual),
    })),
    results: results.map((r) => ({ ...r, value: num(r.value) })),
    gates,
    gateStatus,
    sets,
    names: Object.fromEntries(names.map((n) => [n.exercise_id, n.name_cs])),
  };
}
