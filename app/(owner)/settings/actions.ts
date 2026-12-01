"use server";

import { revalidatePath } from "next/cache";
import { parseSettingsForm } from "@/lib/settings/athlete";
import { createClient } from "@/lib/supabase/server";
import { getOwnerCheck } from "@/lib/auth";
import { runGarminSync, testGarminConnection, type SyncResult } from "@/lib/garmin/sync";
import { backfillDateError } from "@/lib/garmin/sync-plan";
import { getAccessToken } from "@/lib/garmin/client";
import { probeHealth, type ProbeResult } from "@/lib/garmin/health";
import { pragueToday } from "@/lib/overview/queries";
import { recomputeMetrics } from "@/lib/analytics/metrics-db";
import { generateShareToken } from "@/lib/share/generate";
import { isShareTokenFormat, parsePrivacyZone } from "@/lib/share/token";

export type SaveSettingsState = { ok: boolean; errors: string[] };

/** Save a settings version. Same "valid from" date overwrites that version. RLS limits writes to the owner. */
export async function saveSettings(_prev: SaveSettingsState, form: FormData): Promise<SaveSettingsState> {
  const parsed = parseSettingsForm(form);
  if (!parsed.value) return { ok: false, errors: parsed.errors };

  const supabase = await createClient();
  const { error } = await supabase.from("athlete_settings").upsert(parsed.value, { onConflict: "valid_from" });
  if (error) return { ok: false, errors: [`Uložení selhalo: ${error.message}`] };

  revalidatePath("/settings");
  revalidatePath("/activity/[id]", "page");
  return { ok: true, errors: [] };
}

export type GarminActionState = { ok: boolean; message: string } | null;

function garminKey() {
  return process.env.GARMIN_API_KEY?.trim() || null;
}

const NO_KEY = "Klíč GARMIN_API_KEY není nastavený ve Vercelu (nebo v .env.local).";

/** Verify the API key and the activity list call without importing anything. */
export async function testGarminConnectionAction(): Promise<GarminActionState> {
  const key = garminKey();
  if (!key) return { ok: false, message: NO_KEY };
  if ((await getOwnerCheck()).status !== "owner") return { ok: false, message: "Jen pro majitele." };
  return testGarminConnection(key);
}

export type HealthProbeState = { ok: boolean; message: string; date?: string; results?: ProbeResult[] } | null;

/**
 * Step 1 of reading health data from the watch: call the sleep, heart rate, HRV, Body Battery,
 * stress and weight endpoints for today and show what they return (field names and types only).
 * The same structure goes to the server log, so the mapping can be written from real responses
 * instead of guessed field names. Nothing is saved.
 */
export async function probeGarminHealth(): Promise<HealthProbeState> {
  const key = garminKey();
  if (!key) return { ok: false, message: NO_KEY };
  if ((await getOwnerCheck()).status !== "owner") return { ok: false, message: "Jen pro majitele." };
  const date = pragueToday();
  try {
    const token = await getAccessToken(key);
    const results = await probeHealth(token, date);
    for (const r of results) console.log("[garmin-health-shape]", JSON.stringify({ date, key: r.key, status: r.status, shape: r.shape }));
    const ok = results.filter((r) => r.status === 200).length;
    return { ok: ok > 0, message: `Odpovědělo ${ok} z ${results.length} zdrojů (${date}).`, date, results };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Chyba při volání Garminu." };
  }
}

/** Pull new activities from Garmin now (at most 10 per click). */
export async function syncGarminNow(): Promise<GarminActionState> {
  const key = garminKey();
  if (!key) return { ok: false, message: NO_KEY };
  if ((await getOwnerCheck()).status !== "owner") return { ok: false, message: "Jen pro majitele." };
  const supabase = await createClient();

  return syncMessage(await runGarminSync(supabase, key));
}

/** Download older history from the given date (at most 10 per click; click again to continue). */
export async function backfillGarmin(_prev: GarminActionState, form: FormData): Promise<GarminActionState> {
  const key = garminKey();
  if (!key) return { ok: false, message: NO_KEY };
  if ((await getOwnerCheck()).status !== "owner") return { ok: false, message: "Jen pro majitele." };
  const from = String(form.get("from") ?? "");
  const err = backfillDateError(from, new Date());
  if (err) return { ok: false, message: err };
  const supabase = await createClient();
  const r = syncMessage(await runGarminSync(supabase, key, { startDate: from }));
  if (r?.ok && !r.message.includes("klikni znovu")) return { ok: true, message: `${r.message} Historie od ${from} je kompletní.` };
  return r;
}

function syncMessage(r: SyncResult): GarminActionState {
  revalidatePath("/settings");
  revalidatePath("/");
  if (r.status === "busy") return { ok: false, message: "Synchronizace už běží, zkus to za chvíli." };
  if (r.status === "error") return { ok: false, message: r.message };

  const parts = [`Nových aktivit: ${r.imported}`];
  if (r.duplicates) parts.push(`už nahraných: ${r.duplicates}`);
  if (r.failed.length) parts.push(`chyb: ${r.failed.length} (${r.failed[0]})`);
  if (r.more) parts.push("další čekají, klikni znovu");
  return { ok: r.failed.length === 0 || r.imported > 0, message: `${parts.join(", ")}.` };
}

export type RecomputeState = { ok: boolean; message: string; since?: string; remaining?: number } | null;

/** Recompute activity metrics in batches. "all" keeps a start timestamp so repeated clicks continue. */
export async function recomputeMetricsAction(prev: RecomputeState, form: FormData): Promise<RecomputeState> {
  if ((await getOwnerCheck()).status !== "owner") return { ok: false, message: "Jen pro majitele." };
  const mode = form.get("mode") === "all" ? "all" : "missing";
  const since = mode === "all" ? (prev?.since && prev.remaining ? prev.since : new Date().toISOString()) : undefined;
  const supabase = await createClient();
  const r = await recomputeMetrics(supabase, { mode, since });
  revalidatePath("/settings");
  revalidatePath("/");
  const message =
    r.processed === 0 && r.remaining === 0
      ? "Vše je spočítané."
      : `Spočítáno ${r.processed}${r.remaining ? `, zbývá ${r.remaining}, klikni znovu` : ", hotovo"}.`;
  return { ok: true, message, since, remaining: r.remaining };
}

export type ShareState = { ok: boolean; message: string } | null;

/** Create a new read-only share link. */
export async function createShareLink(_prev: ShareState, form: FormData): Promise<ShareState> {
  if ((await getOwnerCheck()).status !== "owner") return { ok: false, message: "Jen pro majitele." };
  const zone = parsePrivacyZone(form.get("privacy_zone_m"));
  if (zone == null) return { ok: false, message: "Privacy zóna musí být celé číslo 0–5000 m." };
  const supabase = await createClient();
  const { error } = await supabase.from("share_links").insert({ token: generateShareToken(), privacy_zone_m: zone });
  if (error) return { ok: false, message: `Odkaz se nepodařilo vytvořit: ${error.message}` };
  revalidatePath("/settings");
  return { ok: true, message: "Odkaz vytvořen." };
}

/** Revoke a share link. It stops working immediately and cannot be reactivated. */
export async function revokeShareLink(token: string): Promise<ShareState> {
  if ((await getOwnerCheck()).status !== "owner") return { ok: false, message: "Jen pro majitele." };
  if (!isShareTokenFormat(token)) return { ok: false, message: "Neplatný odkaz." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("share_links")
    .update({ revoked_at: new Date().toISOString() })
    .eq("token", token)
    .is("revoked_at", null);
  if (error) return { ok: false, message: `Zrušení selhalo: ${error.message}` };
  revalidatePath("/settings");
  return { ok: true, message: "Odkaz zrušen." };
}
