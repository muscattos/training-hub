import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadStreamsFile } from "@/lib/activities/queries";
import type { StreamsFile } from "@/lib/activities/streams-file";
import { localDay } from "@/lib/calendar/dates";
import { listSettings } from "@/lib/settings/queries";
import type { AthleteSettingsRow } from "@/lib/settings/athlete";
import { computeActivityMetrics } from "./metrics";

type ActivityForMetrics = {
  id: string;
  start_time: string;
  timezone: string | null;
  avg_speed: number | null;
  avg_hr: number | null;
  streams_path: string | null;
};

const COLS = "id, start_time, timezone, avg_speed, avg_hr, streams_path";

async function store(
  supabase: SupabaseClient,
  a: ActivityForMetrics,
  file: Pick<StreamsFile, "streams" | "garminTimeInZone"> | null,
  versions: AthleteSettingsRow[],
) {
  const m = computeActivityMetrics(
    { localDay: localDay(a.start_time, a.timezone), avg_speed: a.avg_speed, avg_hr: a.avg_hr, file },
    versions,
  );
  const { zone_source: _source, ...row } = m;
  void _source;
  const { error } = await supabase
    .from("activity_metrics")
    .upsert({ activity_id: a.id, ...row, computed_at: new Date().toISOString() }, { onConflict: "activity_id" });
  return !error;
}

/** Compute and store metrics for one activity. `file` can be passed when it is already in memory (import). */
export async function storeActivityMetrics(
  supabase: SupabaseClient,
  activityId: string,
  file?: Pick<StreamsFile, "streams" | "garminTimeInZone"> | null,
): Promise<boolean> {
  try {
    const { data: a } = await supabase.from("activities").select(COLS).eq("id", activityId).maybeSingle();
    if (!a) return false;
    const [versions, f] = await Promise.all([
      listSettings(supabase),
      file !== undefined ? Promise.resolve(file) : loadStreamsFile(supabase, a.streams_path),
    ]);
    return store(supabase, a as ActivityForMetrics, f, versions);
  } catch {
    return false;
  }
}

export type RecomputeResult = { processed: number; remaining: number };

/**
 * Recompute in batches (each activity downloads its streams file).
 * mode "missing": activities without a metrics row. mode "all": rows computed before `since`.
 */
export async function recomputeMetrics(
  supabase: SupabaseClient,
  opts: { mode: "missing" | "all"; since?: string; limit?: number },
): Promise<RecomputeResult> {
  const limit = opts.limit ?? 15;
  const [{ data: acts }, { data: rows }] = await Promise.all([
    supabase.from("activities").select("id").order("start_time", { ascending: false }),
    supabase.from("activity_metrics").select("activity_id, computed_at"),
  ]);
  const computedAt = new Map((rows ?? []).map((r) => [r.activity_id as string, r.computed_at as string]));
  const todo = (acts ?? [])
    .map((a) => a.id as string)
    .filter((id) => {
      const at = computedAt.get(id);
      if (!at) return true;
      return opts.mode === "all" && opts.since ? at < opts.since : false;
    });
  const batch = todo.slice(0, limit);
  if (!batch.length) return { processed: 0, remaining: 0 };

  const versions = await listSettings(supabase);
  const { data: details } = await supabase.from("activities").select(COLS).in("id", batch);
  let processed = 0;
  for (const a of (details ?? []) as ActivityForMetrics[]) {
    const file = await loadStreamsFile(supabase, a.streams_path).catch(() => null);
    if (await store(supabase, a, file, versions)) processed++;
  }
  return { processed, remaining: todo.length - batch.length };
}
