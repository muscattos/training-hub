import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { activePrograms } from "@/lib/programs/session-db";
import type { WorkoutItem } from "@/lib/programs/workout";
import { programItemsToSession, sessionKindFor, uniqueProgramSessions, type ProgramSessionRow, type UniqueProgramSession } from "./from-program";
import type { SessionItem, SessionKind } from "./model";

export type ProgramSessionGroup = { programId: string; programTitle: string; sessions: UniqueProgramSession[] };

/** Each title of every active program once, for the "Jednotky" list. Never throws (the list is a bonus). */
export async function loadProgramSessionGroups(supabase: SupabaseClient, today: string): Promise<ProgramSessionGroup[]> {
  try {
    const programs = await activePrograms(supabase);
    return await Promise.all(
      programs.map(async (p) => {
        const { data } = await supabase
          .from("program_sessions")
          .select("session_id, date, kind, title, duration_min")
          .eq("version_id", p.active_version_id)
          .limit(2000);
        return { programId: p.id, programTitle: p.title, sessions: uniqueProgramSessions((data ?? []) as ProgramSessionRow[], today) };
      }),
    );
  } catch {
    return [];
  }
}

export type ProgramSessionCopy = {
  programId: string;
  programTitle: string;
  sessionId: string;
  title: string;
  kind: SessionKind;
  description: string | null;
  duration_min: number | null;
  items: SessionItem[];
};

/** One program session (active version) as an editor session: the lines with exercise names. */
export async function loadProgramSessionCopy(supabase: SupabaseClient, programId: string, sessionId: string): Promise<ProgramSessionCopy | null> {
  const { data: program } = await supabase.from("programs").select("id, title, active_version_id").eq("id", programId).maybeSingle();
  if (!program?.active_version_id) return null;
  const v = program.active_version_id as string;
  const [{ data: session }, { data: items }] = await Promise.all([
    supabase.from("program_sessions").select("session_id, kind, title, duration_min, notes").eq("version_id", v).eq("session_id", sessionId).maybeSingle(),
    supabase
      .from("program_session_items")
      .select("item_order, block, superset, exercise_id, sets, reps, load, tempo, rest_s, side, evidence, note")
      .eq("version_id", v)
      .eq("session_id", sessionId)
      .order("item_order"),
  ]);
  if (!session) return null;
  const list = (items ?? []) as WorkoutItem[];
  const ids = [...new Set(list.map((i) => i.exercise_id))];
  const { data: ex } = ids.length
    ? await supabase.from("program_exercises").select("exercise_id, name_cs").eq("version_id", v).in("exercise_id", ids)
    : { data: [] };
  const names = Object.fromEntries((ex ?? []).map((e) => [e.exercise_id as string, e.name_cs as string]));
  return {
    programId,
    programTitle: program.title as string,
    sessionId,
    title: (session.title as string).slice(0, 120),
    kind: sessionKindFor(session.kind as string),
    description: (session.notes as string | null)?.slice(0, 2000) ?? null,
    duration_min: (session.duration_min as number | null) ?? null,
    items: programItemsToSession(list, names),
  };
}
