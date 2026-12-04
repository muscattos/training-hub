import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { importFitBytes } from "@/lib/activities/import";
import { downloadActivityFit, getAccessToken, listActivities, GarminApiError } from "./client";
import { addDays } from "@/lib/calendar/dates";
import { syncDailyHealth, type HealthSyncResult } from "./health-db";
import { isSyncRunning, newActivityIds, syncStartDate } from "./sync-plan";

export type SyncResult =
  | { status: "ok"; imported: number; duplicates: number; failed: string[]; more: boolean; health: HealthSyncResult }
  | { status: "busy" }
  | { status: "error"; message: string };

const PAGE = 50;

/**
 * Pull new activities from Garmin and import their FIT files.
 * Runs as the signed-in owner (RLS) or as the cron with a client scoped to the owner. At most `maxImports` per run so one run
 * fits into a Vercel function; the next run continues where this one stopped.
 */
export type SyncOptions = {
  /** Whose account the activities go to (the owner: the Garmin key is theirs). */
  userId: string;
  maxImports?: number;
  /** Backfill: list from this local date (YYYY-MM-DD) instead of "latest activity − 3 days". */
  startDate?: string;
  endDate?: string;
};

export async function runGarminSync(supabase: SupabaseClient, apiKey: string, opts: SyncOptions): Promise<SyncResult> {
  const maxImports = opts.maxImports ?? 10;
  const now = new Date();
  const { data: last } = await supabase
    .from("sync_log")
    .select("status, started_at")
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (isSyncRunning(last, now)) return { status: "busy" };

  const { data: log, error: logError } = await supabase.from("sync_log").insert({}).select("id").single();
  if (logError) return { status: "error", message: `Nepodařilo se založit záznam synchronizace: ${logError.message}` };

  const finish = async (status: "ok" | "error", newActivities: number, error?: string) => {
    await supabase
      .from("sync_log")
      .update({ status, finished_at: new Date().toISOString(), new_activities: newActivities, error: error ?? null })
      .eq("id", log.id);
  };

  try {
    const token = await getAccessToken(apiKey);
    let startDate = opts.startDate;
    if (!startDate) {
      const { data: latest } = await supabase
        .from("activities")
        .select("start_time")
        .order("start_time", { ascending: false })
        .limit(1)
        .maybeSingle();
      startDate = syncStartDate(latest?.start_time ?? null, now);
    }
    const endDate = opts.endDate;

    let imported = 0;
    let duplicates = 0;
    const failed: string[] = [];
    let more = false;

    for (let start = 0; ; start += PAGE) {
      const page = await listActivities(token, { startDate, endDate, start, limit: PAGE });
      const ids = page.map((a) => a.activityId);
      const { data: known } = ids.length
        ? await supabase.from("activities").select("garmin_activity_id").in("garmin_activity_id", ids)
        : { data: [] };
      const todo = newActivityIds(ids, (known ?? []).map((k) => Number(k.garmin_activity_id)));

      for (const id of todo) {
        if (imported + duplicates + failed.length >= maxImports) {
          more = true;
          break;
        }
        try {
          const fit = await downloadActivityFit(token, id);
          const r = await importFitBytes(supabase, opts.userId, fit, { fileName: `${id}_ACTIVITY.fit`, source: "garmin_api", garminId: id });
          if (r.status === "imported") imported++;
          else if (r.status === "duplicate") {
            duplicates++;
            // same training uploaded manually before: remember its Garmin id so it is skipped next time
            await supabase.from("activities").update({ garmin_activity_id: id }).eq("id", r.activityId).is("garmin_activity_id", null);
          } else failed.push(`${id}: ${r.message}`);
        } catch (e) {
          failed.push(`${id}: ${e instanceof Error ? e.message : "neznámá chyba"}`);
        }
      }
      if (more || page.length < PAGE) break;
    }

    // Health data (sleep, resting HR, HRV, Body Battery…) for yesterday and today; never fails the activity sync.
    const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Prague" });
    const health = await syncDailyHealth(supabase, token, addDays(today, -1), today).catch(
      (e): HealthSyncResult => ({ ok: false, message: e instanceof Error ? e.message : "neznámá chyba" }),
    );
    if (!health.ok) console.error("[garmin-health-sync]", health.message);

    await finish(failed.length > 0 && imported === 0 ? "error" : "ok", imported, failed.join("\n") || undefined);
    return { status: "ok", imported, duplicates, failed, more, health };
  } catch (e) {
    const message = e instanceof GarminApiError || e instanceof Error ? e.message : "Neznámá chyba.";
    await finish("error", 0, message);
    return { status: "error", message };
  }
}

/** Check the key and the activity list without importing anything. */
export async function testGarminConnection(apiKey: string): Promise<{ ok: boolean; message: string }> {
  try {
    const token = await getAccessToken(apiKey);
    const list = await listActivities(token, { limit: 1 });
    return {
      ok: true,
      message: list.length
        ? `Spojení funguje. Poslední aktivita v Garminu: ${list[0].activityName ?? list[0].activityId}.`
        : "Spojení funguje, Garmin nevrátil žádnou aktivitu.",
    };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Neznámá chyba." };
  }
}
