import "server-only";
import { gunzipSync } from "node:zlib";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { StreamsFile } from "./streams-file";
import { commentCounts } from "@/lib/comments/queries";

export const ACTIVITY_LIST_COLUMNS =
  "id, sport, sub_sport, activity_type, load_kg, name, start_time, timezone, elapsed_s, moving_s, distance_m, ascent_m, avg_hr, has_gps" as const;

export type ActivityListRow = {
  id: string;
  sport: string;
  sub_sport: string | null;
  activity_type: string | null;
  load_kg: number | null;
  name: string | null;
  start_time: string;
  timezone: string | null;
  elapsed_s: number | null;
  moving_s: number | null;
  distance_m: number | null;
  ascent_m: number | null;
  avg_hr: number | null;
  has_gps: boolean;
  /** Filled by listActivities. */
  comment_count?: number;
};

/** Newest activities first. RLS limits this to the owner. */
export async function listActivities(supabase: SupabaseClient, limit = 100): Promise<ActivityListRow[]> {
  const { data, error } = await supabase
    .from("activities")
    .select(ACTIVITY_LIST_COLUMNS)
    .order("start_time", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Failed to load activities: ${error.message}`);
  const rows = (data ?? []) as ActivityListRow[];
  const counts = await commentCounts(supabase, rows.map((r) => r.id));
  return rows.map((r) => ({ ...r, comment_count: counts.get(r.id) ?? 0 }));
}

export type ActivityDetailRow = ActivityListRow & {
  source: string;
  garmin_activity_id: number | null;
  descent_m: number | null;
  max_hr: number | null;
  avg_speed: number | null;
  max_speed: number | null;
  avg_cadence: number | null;
  calories: number | null;
  te_aerobic: number | null;
  te_anaerobic: number | null;
  has_running_dynamics: boolean;
  has_power: boolean;
  streams_path: string | null;
  notes: string | null;
  body_mass_kg: number | null;
  terrain: string | null;
  extra: Record<string, string>;
  planned_workout_id: string | null;
};

export type LapRow = {
  idx: number;
  start_offset_s: number | null;
  elapsed_s: number | null;
  distance_m: number | null;
  avg_hr: number | null;
  max_hr: number | null;
  avg_speed: number | null;
  avg_cadence: number | null;
  ascent_m: number | null;
  avg_gct_ms: number | null;
};

export async function getActivity(
  supabase: SupabaseClient,
  id: string,
): Promise<{ activity: ActivityDetailRow; laps: LapRow[] } | null> {
  // Both queries only need the id, so run them side by side (one round trip, not two)
  const [{ data: activity, error }, { data: laps, error: lapsError }] = await Promise.all([
    supabase.from("activities").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("laps")
      .select("idx, start_offset_s, elapsed_s, distance_m, avg_hr, max_hr, avg_speed, avg_cadence, ascent_m, avg_gct_ms")
      .eq("activity_id", id)
      .order("idx"),
  ]);
  if (error) throw new Error(`Failed to load activity: ${error.message}`);
  if (!activity) return null;
  if (lapsError) throw new Error(`Failed to load laps: ${lapsError.message}`);
  return { activity: activity as ActivityDetailRow, laps: (laps ?? []) as LapRow[] };
}

/** Download and decompress the per-activity streams file (null if missing). */
export async function loadStreamsFile(supabase: SupabaseClient, path: string | null): Promise<StreamsFile | null> {
  if (!path) return null;
  const { data, error } = await supabase.storage.from("streams").download(path);
  if (error || !data) return null;
  const json = gunzipSync(Buffer.from(await data.arrayBuffer())).toString("utf8");
  return JSON.parse(json) as StreamsFile;
}

/** Body mass from the most recent activity that has one (prefills the rucking form). */
export async function lastBodyMass(supabase: SupabaseClient): Promise<number | null> {
  const { data } = await supabase
    .from("activities")
    .select("body_mass_kg")
    .not("body_mass_kg", "is", null)
    .order("start_time", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data?.body_mass_kg as number | undefined) ?? null;
}
