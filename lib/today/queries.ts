import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { planStatus } from "@/lib/plan/pairing";
import { addDays } from "@/lib/calendar/dates";
import { MOBILITY_KINDS, mobilityWeek, mondayOf, type MobilityWeek } from "./mobility";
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

/**
 * Days of this week (Mon–Sun) with mobility planned and done: program sessions of kind mobility /
 * mobility-micro in an active program version, and own sessions of kind "mobility". Done = finished log.
 */
export async function loadMobilityWeek(supabase: SupabaseClient, today: string): Promise<MobilityWeek> {
  const from = mondayOf(today);
  const to = addDays(from, 6);

  const [{ data: programs }, { data: logs }, { data: ownPlanned }] = await Promise.all([
    supabase.from("programs").select("active_version_id").not("active_version_id", "is", null),
    supabase
      .from("workout_logs")
      .select("date, version_id, session_id, session_template_id")
      .gte("date", from)
      .lte("date", to)
      .not("finished_at", "is", null),
    supabase.from("planned_workouts").select("date, session_template_id").eq("source", "template").gte("date", from).lte("date", to),
  ]);

  const versions = [...new Set([...(programs ?? []).map((p) => p.active_version_id as string), ...(logs ?? []).flatMap((l) => (l.version_id ? [l.version_id as string] : []))])];
  const templates = [
    ...new Set([...(logs ?? []), ...(ownPlanned ?? [])].flatMap((r) => (r.session_template_id ? [r.session_template_id as string] : []))),
  ];
  const [{ data: sessions }, { data: tpl }] = await Promise.all([
    versions.length
      ? supabase.from("program_sessions").select("version_id, session_id, date, kind").in("version_id", versions).in("kind", [...MOBILITY_KINDS]).gte("date", from).lte("date", to)
      : Promise.resolve({ data: [] as { version_id: string; session_id: string; date: string; kind: string }[] }),
    templates.length
      ? supabase.from("session_templates").select("id, kind").in("id", templates).eq("kind", "mobility")
      : Promise.resolve({ data: [] as { id: string; kind: string }[] }),
  ]);

  const activeVersions = new Set((programs ?? []).map((p) => p.active_version_id as string));
  const mobilitySession = new Set((sessions ?? []).map((s) => `${s.version_id}|${s.session_id}`));
  const mobilityTemplate = new Set((tpl ?? []).map((t) => t.id as string));

  const planned = [
    ...(sessions ?? []).filter((s) => activeVersions.has(s.version_id) && s.date >= from && s.date <= to).map((s) => s.date as string),
    ...(ownPlanned ?? []).filter((p) => p.session_template_id && mobilityTemplate.has(p.session_template_id as string)).map((p) => p.date as string),
  ];
  const done = (logs ?? [])
    .filter(
      (l) =>
        (l.version_id && mobilitySession.has(`${l.version_id}|${l.session_id}`)) ||
        (l.session_template_id && mobilityTemplate.has(l.session_template_id as string)),
    )
    .map((l) => l.date as string);
  return mobilityWeek(today, planned, done);
}
