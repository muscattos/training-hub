import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { planStatus } from "@/lib/plan/pairing";
import type { TodayPlan } from "./plan";

const COLUMNS =
  "id, date, sport, title, description, planned_duration_s, planned_distance_m, status, source, program_session_id, program_versions(program_id)" as const;

type Row = Omit<TodayPlan, "program_id" | "status"> & {
  status: TodayPlan["status"];
  program_versions: { program_id: string } | { program_id: string }[] | null;
};

/** Planned workouts on days [from, to] (inclusive) with their status (done when a recording is paired). */
export async function loadPlansBetween(supabase: SupabaseClient, from: string, to: string, today: string): Promise<TodayPlan[]> {
  const { data, error } = await supabase
    .from("planned_workouts")
    .select(COLUMNS)
    .gte("date", from)
    .lte("date", to)
    .order("date")
    .order("created_at");
  if (error) throw new Error(`Failed to load plan: ${error.message}`);
  const rows = (data ?? []) as unknown as Row[];
  if (!rows.length) return [];

  const { data: linked } = await supabase
    .from("activities")
    .select("planned_workout_id, elapsed_s, distance_m")
    .in("planned_workout_id", rows.map((r) => r.id));
  const byPlan = new Map<string, { elapsed_s: number | null; distance_m: number | null }[]>();
  for (const a of linked ?? []) {
    const list = byPlan.get(a.planned_workout_id as string) ?? [];
    list.push(a as { elapsed_s: number | null; distance_m: number | null });
    byPlan.set(a.planned_workout_id as string, list);
  }

  return rows.map(({ program_versions, ...r }) => {
    const version = Array.isArray(program_versions) ? program_versions[0] : program_versions;
    return {
      ...r,
      program_id: version?.program_id ?? null,
      status: planStatus(r, byPlan.get(r.id) ?? [], today),
    };
  });
}
