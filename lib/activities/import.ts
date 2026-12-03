import "server-only";
import { gzipSync } from "node:zlib";
import type { SupabaseClient } from "@supabase/supabase-js";
import { parseFit, FitParseError } from "@/lib/fit/parse";
import { garminIdFromFilename } from "./garmin-id";
import { sportLabel } from "./sports";
import { fitPath, streamsPath, type StreamsFile } from "./streams-file";
import { pairNewActivities } from "@/lib/plan/pairing-db";
import { storeActivityMetrics } from "@/lib/analytics/metrics-db";

export type ImportResult =
  | { status: "imported"; activityId: string; fileName: string; title: string }
  | { status: "duplicate"; activityId: string; fileName: string; title: string }
  | { status: "error"; fileName: string; message: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Turn a FIT file that the browser already uploaded to Storage (`fit/<userId>/<activityId>.fit`)
 * into rows in `activities` + `laps` and a streams file. Runs as the signed-in user (RLS),
 * or as the Garmin cron with a client scoped to the owner.
 */
export async function importUploadedFit(
  supabase: SupabaseClient,
  userId: string,
  activityId: string,
  fileName: string,
  opts: { source?: "fit_upload" | "garmin_api"; garminId?: number } = {},
): Promise<ImportResult> {
  if (!UUID_RE.test(activityId)) return { status: "error", fileName, message: "Neplatné ID." };

  const path = fitPath(userId, activityId);
  const { data: blob, error: dlError } = await supabase.storage.from("fit").download(path);
  if (dlError || !blob) {
    return { status: "error", fileName, message: `Soubor se nepodařilo načíst: ${dlError?.message ?? "?"}` };
  }

  let parsed;
  try {
    parsed = parseFit(new Uint8Array(await blob.arrayBuffer()));
  } catch (e) {
    await supabase.storage.from("fit").remove([path]);
    const message = e instanceof FitParseError ? e.message : "Soubor se nepodařilo dekódovat.";
    return { status: "error", fileName, message };
  }

  const garminId = opts.garminId ?? garminIdFromFilename(fileName);
  const title = `${parsed.profileName ?? sportLabel(parsed.sport, parsed.subSport)}`;

  // Deduplicate: same Garmin activity id, or the same start time.
  const dupQuery = garminId
    ? supabase.from("activities").select("id").or(`garmin_activity_id.eq.${garminId},start_time.eq.${parsed.startTime.toISOString()}`)
    : supabase.from("activities").select("id").eq("start_time", parsed.startTime.toISOString());
  const { data: dups, error: dupError } = await dupQuery.limit(1);
  if (dupError) return { status: "error", fileName, message: dupError.message };
  if (dups && dups.length > 0) {
    await supabase.storage.from("fit").remove([path]);
    return { status: "duplicate", activityId: dups[0].id, fileName, title };
  }

  const streamsFile: StreamsFile = {
    version: 1,
    streams: parsed.streams,
    sets: parsed.sets,
    garminTimeInZone: parsed.garminTimeInZone,
    devices: parsed.devices,
    profileName: parsed.profileName,
    isManual: parsed.isManual,
  };
  const gz = gzipSync(Buffer.from(JSON.stringify(streamsFile)));
  const sPath = streamsPath(userId, activityId);
  const { error: upError } = await supabase.storage
    .from("streams")
    .upload(sPath, gz, { contentType: "application/gzip", upsert: true });
  if (upError) return { status: "error", fileName, message: `Časové řady se nepodařilo uložit: ${upError.message}` };

  const { error: insError } = await supabase.from("activities").insert({
    id: activityId,
    source: opts.source ?? "fit_upload",
    garmin_activity_id: garminId,
    sport: parsed.sport,
    sub_sport: parsed.subSport,
    name: title,
    start_time: parsed.startTime.toISOString(),
    timezone: parsed.timezone,
    elapsed_s: parsed.elapsedS,
    moving_s: parsed.movingS,
    distance_m: parsed.distanceM,
    ascent_m: parsed.ascentM,
    descent_m: parsed.descentM,
    avg_hr: parsed.avgHr,
    max_hr: parsed.maxHr,
    avg_speed: parsed.avgSpeed,
    max_speed: parsed.maxSpeed,
    avg_cadence: parsed.avgCadence,
    calories: parsed.calories,
    te_aerobic: parsed.teAerobic,
    te_anaerobic: parsed.teAnaerobic,
    has_gps: parsed.hasGps,
    has_running_dynamics: parsed.hasRunningDynamics,
    has_power: parsed.hasPower,
    fit_path: path,
    streams_path: sPath,
  });
  if (insError) {
    await supabase.storage.from("streams").remove([sPath]);
    return { status: "error", fileName, message: `Aktivitu se nepodařilo uložit: ${insError.message}` };
  }

  if (parsed.laps.length > 0) {
    const { error: lapError } = await supabase.from("laps").insert(
      parsed.laps.map((l) => ({
        activity_id: activityId,
        idx: l.idx,
        start_offset_s: l.startOffsetS,
        elapsed_s: l.elapsedS,
        distance_m: l.distanceM,
        avg_hr: l.avgHr,
        max_hr: l.maxHr,
        avg_speed: l.avgSpeed,
        avg_cadence: l.avgCadence,
        ascent_m: l.ascentM,
        avg_gct_ms: l.avgGctMs,
        trigger: l.trigger,
      })),
    );
    if (lapError) {
      return { status: "error", fileName, message: `Aktivita uložena, ale kola ne: ${lapError.message}` };
    }
  }

  await Promise.all([
    pairNewActivities(supabase, [activityId]),
    storeActivityMetrics(supabase, activityId, { streams: parsed.streams, garminTimeInZone: parsed.garminTimeInZone }),
  ]);
  return { status: "imported", activityId, fileName, title };
}

/** Store FIT bytes (e.g. downloaded from Garmin) in Storage and import them like an upload. */
export async function importFitBytes(
  supabase: SupabaseClient,
  userId: string,
  bytes: Uint8Array,
  opts: { fileName: string; source: "fit_upload" | "garmin_api"; garminId?: number },
): Promise<ImportResult> {
  const activityId = crypto.randomUUID();
  const { error } = await supabase.storage
    .from("fit")
    .upload(fitPath(userId, activityId), bytes, { contentType: "application/octet-stream", upsert: false });
  if (error) return { status: "error", fileName: opts.fileName, message: `FIT se nepodařilo uložit: ${error.message}` };
  return importUploadedFit(supabase, userId, activityId, opts.fileName, { source: opts.source, garminId: opts.garminId });
}
