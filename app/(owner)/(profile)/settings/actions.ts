"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { parseSettingsForm } from "@/lib/settings/athlete";
import { createClient } from "@/lib/supabase/server";
import { getMember } from "@/lib/auth";
import { runGarminSync, testGarminConnection, type SyncResult } from "@/lib/garmin/sync";
import { backfillDateError } from "@/lib/garmin/sync-plan";
import { getAccessToken } from "@/lib/garmin/client";
import { syncDailyHealth } from "@/lib/garmin/health-db";
import { addDays } from "@/lib/calendar/dates";
import { pragueToday } from "@/lib/overview/queries";
import { recomputeMetrics } from "@/lib/analytics/metrics-db";
import { generateShareToken } from "@/lib/share/generate";
import { isShareTokenFormat, parsePrivacyZone } from "@/lib/share/token";
import { newPasswordError, passwordUpdateErrorMessage } from "@/lib/login/password";
import { generateInviteCode, INVITE_VALID_DAYS, parseDisplayName } from "@/lib/invites/invite";

const HEALTH_BACKFILL_DAYS = 28;

export type SaveSettingsState = { ok: boolean; errors: string[] };

/** Save a settings version. Same "valid from" date overwrites that version. RLS keeps each user to their own rows. */
export async function saveSettings(_prev: SaveSettingsState, form: FormData): Promise<SaveSettingsState> {
  const parsed = parseSettingsForm(form);
  if (!parsed.value) return { ok: false, errors: parsed.errors };

  const supabase = await createClient();
  const { error } = await supabase.from("athlete_settings").upsert(parsed.value, { onConflict: "user_id,valid_from" });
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
  if (!(await getMember())?.isOwner) return { ok: false, message: "Garmin je propojený jen s účtem vlastníka." };
  return testGarminConnection(key);
}


/** Download the last HEALTH_BACKFILL_DAYS days of health data (sleep, resting HR, HRV, Body Battery, stress, weight). */
export async function backfillGarminHealth(): Promise<GarminActionState> {
  const key = garminKey();
  if (!key) return { ok: false, message: NO_KEY };
  if (!(await getMember())?.isOwner) return { ok: false, message: "Garmin je propojený jen s účtem vlastníka." };
  const today = pragueToday();
  try {
    const token = await getAccessToken(key);
    const r = await syncDailyHealth(await createClient(), token, addDays(today, -(HEALTH_BACKFILL_DAYS - 1)), today);
    if (!r.ok) return { ok: false, message: `Uložení selhalo: ${r.message}` };
    revalidatePath("/checkin");
    const note = r.partial
      ? " Uložil se jen základ (spánek, tep, HRV, Body Battery, stres). Pro fáze spánku, skóre a váhu spusť migraci 20261201020000_daily_health_garmin.sql."
      : "";
    return { ok: true, message: `Uloženo ${r.days} dní zdravotních dat.${note}` };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Chyba při volání Garminu." };
  }
}

/** Pull new activities from Garmin now (at most 10 per click). */
export async function syncGarminNow(): Promise<GarminActionState> {
  const key = garminKey();
  if (!key) return { ok: false, message: NO_KEY };
  const m = await getMember();
  if (!m?.isOwner) return { ok: false, message: "Garmin je propojený jen s účtem vlastníka." };
  return syncMessage(await runGarminSync(m.supabase, key, { userId: m.userId }));
}

/** Download older history from the given date (at most 10 per click; click again to continue). */
export async function backfillGarmin(_prev: GarminActionState, form: FormData): Promise<GarminActionState> {
  const key = garminKey();
  if (!key) return { ok: false, message: NO_KEY };
  const m = await getMember();
  if (!m?.isOwner) return { ok: false, message: "Garmin je propojený jen s účtem vlastníka." };
  const from = String(form.get("from") ?? "");
  const err = backfillDateError(from, new Date());
  if (err) return { ok: false, message: err };
  const r = syncMessage(await runGarminSync(m.supabase, key, { userId: m.userId, startDate: from }));
  if (r?.ok && !r.message.includes("klikni znovu")) return { ok: true, message: `${r.message} Historie od ${from} je kompletní.` };
  return r;
}

function syncMessage(r: SyncResult): GarminActionState {
  revalidatePath("/settings");
  revalidatePath("/");
  revalidatePath("/performance");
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
  if (!(await getMember())) return { ok: false, message: "Nejsi přihlášený." };
  const mode = form.get("mode") === "all" ? "all" : "missing";
  const since = mode === "all" ? (prev?.since && prev.remaining ? prev.since : new Date().toISOString()) : undefined;
  const supabase = await createClient();
  const r = await recomputeMetrics(supabase, { mode, since });
  revalidatePath("/settings");
  revalidatePath("/");
  revalidatePath("/performance");
  const message =
    r.processed === 0 && r.remaining === 0
      ? "Vše je spočítané."
      : `Spočítáno ${r.processed}${r.remaining ? `, zbývá ${r.remaining}, klikni znovu` : ", hotovo"}.`;
  return { ok: true, message, since, remaining: r.remaining };
}

export type ShareState = { ok: boolean; message: string } | null;

/** Create a new read-only share link. */
export async function createShareLink(_prev: ShareState, form: FormData): Promise<ShareState> {
  if (!(await getMember())) return { ok: false, message: "Nejsi přihlášený." };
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
  if (!(await getMember())) return { ok: false, message: "Nejsi přihlášený." };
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

export type PasswordState = { ok: boolean; message: string } | null;

/** Set or change the password, so signing in no longer needs an e-mail. */
export async function setPasswordAction(_prev: PasswordState, form: FormData): Promise<PasswordState> {
  if (!(await getMember())) return { ok: false, message: "Nejsi přihlášený." };

  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  const invalid = newPasswordError(password, confirm);
  if (invalid) return { ok: false, message: invalid };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { ok: false, message: passwordUpdateErrorMessage(error) };
  return { ok: true, message: "Heslo je uložené. Příště se přihlásíš e-mailem a heslem." };
}

export type ProfileState = { ok: boolean; message: string } | null;

/** Change the name shown on comments and to the coach (Auth user_metadata.display_name). */
export async function saveDisplayName(_prev: ProfileState, form: FormData): Promise<ProfileState> {
  const m = await getMember();
  if (!m) return { ok: false, message: "Nejsi přihlášený." };
  const name = parseDisplayName(form.get("name"));
  if (!name) return { ok: false, message: "Jméno má mít 2–40 znaků." };
  const { error } = await m.supabase.auth.updateUser({ data: { display_name: name } });
  if (error) return { ok: false, message: `Uložení selhalo: ${error.message}` };
  // The name travels in the session token: refresh it so the new name shows right away.
  await m.supabase.auth.refreshSession();
  revalidatePath("/", "layout");
  return { ok: true, message: "Jméno uloženo." };
}

export type InviteState = { ok: boolean; message: string } | null;

/** Owner only: a single-use invite code, valid for INVITE_VALID_DAYS days. */
export async function createInvite(_prev: InviteState, form: FormData): Promise<InviteState> {
  const m = await getMember();
  if (!m?.isOwner) return { ok: false, message: "Pozvánky vytváří jen vlastník." };
  const note = String(form.get("note") ?? "").trim().slice(0, 100) || null;
  const expires = new Date(Date.now() + INVITE_VALID_DAYS * 86_400_000).toISOString();
  const { error } = await m.supabase
    .from("invites")
    .insert({ code: generateInviteCode((n) => randomBytes(n)), note, expires_at: expires });
  if (error) return { ok: false, message: `Pozvánku se nepodařilo vytvořit: ${error.message}` };
  revalidatePath("/settings");
  return { ok: true, message: "Pozvánka vytvořena. Pošli odkaz kamarádovi." };
}

/** Owner only: delete an invite (an account already created with it stays). */
export async function deleteInvite(code: string): Promise<InviteState> {
  const m = await getMember();
  if (!m?.isOwner) return { ok: false, message: "Pozvánky spravuje jen vlastník." };
  const { error } = await m.supabase.from("invites").delete().eq("code", code);
  if (error) return { ok: false, message: `Smazání selhalo: ${error.message}` };
  revalidatePath("/settings");
  return { ok: true, message: "Pozvánka smazána." };
}
