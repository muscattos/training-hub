"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { parseSettingsForm } from "@/lib/settings/athlete";
import { createClient } from "@/lib/supabase/server";
import { getMember } from "@/lib/auth";
import { runGarminSync, testGarminConnection, type SyncResult } from "@/lib/garmin/sync";
import { backfillDateError } from "@/lib/garmin/sync-plan";
import { getAccessToken } from "@/lib/garmin/client";
import { deleteGarminKey, loadGarminKey, saveGarminKey } from "@/lib/garmin/connections-db";
import { normalizePastedKey } from "@/lib/garmin/key-crypto";
import { isIsoDay } from "@/lib/calendar/dates";
import { syncDailyHealth } from "@/lib/garmin/health-db";
import { addDays } from "@/lib/calendar/dates";
import { pragueToday } from "@/lib/overview/queries";
import { recomputeMetrics } from "@/lib/analytics/metrics-db";
import { generateShareToken } from "@/lib/share/generate";
import { isShareTokenFormat, parsePrivacyZone } from "@/lib/share/token";
import { newPasswordError, passwordUpdateErrorMessage } from "@/lib/login/password";
import { recoveryErrorMessage, recoveryLink } from "@/lib/login/recovery";
import { createAdminClient } from "@/lib/supabase/admin";
import { headers } from "next/headers";
import { generateInviteCode, INVITE_VALID_DAYS, parseDisplayName } from "@/lib/invites/invite";
import { deleteWorkCalendar, fetchCalendar, saveWorkCalendar, setWorkCalendarCoach } from "@/lib/work-calendar/db";
import { shiftsInRange } from "@/lib/work-calendar/ics";
import { isSecretAddress, normalizeCalendarUrl } from "@/lib/work-calendar/url";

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

const NO_KEY = "Garmin není propojený. Vlož svůj klíč Garmin Personal API výše v kartě Garmin.";

/** The signed-in member and their Garmin key (saved in Profil, or the owner's key in Vercel env). */
type Member = NonNullable<Awaited<ReturnType<typeof getMember>>>;

async function memberWithKey(): Promise<{ error: string } | { m: Member; key: string }> {
  const m = await getMember();
  if (!m) return { error: "Nejsi přihlášený." };
  const { key, connection } = await loadGarminKey(m.supabase, m.isOwner);
  if (connection && !connection.readable) return { error: "Uložený klíč nejde přečíst. Vlož ho prosím znovu." };
  if (!key) return { error: NO_KEY };
  return { m, key };
}

/** Save the user's own Garmin Personal API key after checking that Garmin accepts it. */
export async function connectGarmin(_prev: GarminActionState, form: FormData): Promise<GarminActionState> {
  const m = await getMember();
  if (!m) return { ok: false, message: "Nejsi přihlášený." };
  const key = normalizePastedKey(form.get("key"));
  if (!key) return { ok: false, message: "Tohle nevypadá jako klíč. Zkopíruj ho celý z Garmin Connect." };
  const expires = String(form.get("expires_on") ?? "");
  const expiresOn = isIsoDay(expires) ? expires : null;
  const test = await testGarminConnection(key);
  if (!test.ok) return { ok: false, message: `Garmin klíč nepřijal: ${test.message}` };
  const err = await saveGarminKey(m.supabase, key, expiresOn);
  if (err) return { ok: false, message: `Uložení selhalo: ${err}` };
  revalidatePath("/settings");
  return { ok: true, message: "Garmin je propojený. Nové tréninky se budou stahovat samy každou hodinu; starší dotáhneš níže." };
}

/** Forget the saved key (data already downloaded stays). */
export async function disconnectGarmin(): Promise<GarminActionState> {
  const m = await getMember();
  if (!m) return { ok: false, message: "Nejsi přihlášený." };
  const err = await deleteGarminKey(m.supabase);
  if (err) return { ok: false, message: `Odpojení selhalo: ${err}` };
  revalidatePath("/settings");
  return { ok: true, message: "Garmin je odpojený. Stažené tréninky zůstaly." };
}

/** Verify the API key and the activity list call without importing anything. */
export async function testGarminConnectionAction(): Promise<GarminActionState> {
  const r = await memberWithKey();
  if ("error" in r) return { ok: false, message: r.error };
  return testGarminConnection(r.key);
}

/** Download the last HEALTH_BACKFILL_DAYS days of health data (sleep, resting HR, HRV, Body Battery, stress, weight). */
export async function backfillGarminHealth(): Promise<GarminActionState> {
  const r = await memberWithKey();
  if ("error" in r) return { ok: false, message: r.error };
  const today = pragueToday();
  try {
    const token = await getAccessToken(r.key);
    const h = await syncDailyHealth(r.m.supabase, token, addDays(today, -(HEALTH_BACKFILL_DAYS - 1)), today);
    if (!h.ok) return { ok: false, message: `Uložení selhalo: ${h.message}` };
    revalidatePath("/checkin");
    const note = h.partial
      ? " Uložil se jen základ (spánek, tep, HRV, Body Battery, stres). Pro fáze spánku, skóre a váhu spusť migraci 20261201020000_daily_health_garmin.sql."
      : "";
    return { ok: true, message: `Uloženo ${h.days} dní zdravotních dat.${note}` };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "Chyba při volání Garminu." };
  }
}

/** Pull new activities from Garmin now (at most 10 per click). */
export async function syncGarminNow(): Promise<GarminActionState> {
  const r = await memberWithKey();
  if ("error" in r) return { ok: false, message: r.error };
  return syncMessage(await runGarminSync(r.m.supabase, r.key, { userId: r.m.userId }));
}

/** Download older history from the given date (at most 10 per click; click again to continue). */
export async function backfillGarmin(_prev: GarminActionState, form: FormData): Promise<GarminActionState> {
  const r = await memberWithKey();
  if ("error" in r) return { ok: false, message: r.error };
  const from = String(form.get("from") ?? "");
  const err = backfillDateError(from, new Date());
  if (err) return { ok: false, message: err };
  const res = syncMessage(await runGarminSync(r.m.supabase, r.key, { userId: r.m.userId, startDate: from }));
  if (res?.ok && !res.message.includes("klikni znovu")) return { ok: true, message: `${res.message} Historie od ${from} je kompletní.` };
  return res;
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

const MIGRATION_HINT = "Nejdřív spusť v Supabase SQL Editoru soubor 20261207000000_share_link_plan_edit.sql.";
const missingColumn = (message: string) => message.includes("can_edit_plan");

/** Create a new share link: read-only, or with the right to edit the plan ("can_edit_plan" checkbox). */
export async function createShareLink(_prev: ShareState, form: FormData): Promise<ShareState> {
  if (!(await getMember())) return { ok: false, message: "Nejsi přihlášený." };
  const zone = parsePrivacyZone(form.get("privacy_zone_m"));
  if (zone == null) return { ok: false, message: "Privacy zóna musí být celé číslo 0–5000 m." };
  const supabase = await createClient();
  const canEditPlan = form.get("can_edit_plan") === "on";
  // The column only exists after the migration: send it only when asked, so read-only links work before.
  const row = { token: generateShareToken(), privacy_zone_m: zone, ...(canEditPlan ? { can_edit_plan: true } : {}) };
  const { error } = await supabase.from("share_links").insert(row);
  if (error && missingColumn(error.message)) return { ok: false, message: MIGRATION_HINT };
  if (error) return { ok: false, message: `Odkaz se nepodařilo vytvořit: ${error.message}` };
  revalidatePath("/settings");
  return { ok: true, message: "Odkaz vytvořen." };
}

/** Give or take away a link's right to edit the plan. Takes effect on the coach's next click. */
export async function setSharePlanEditing(token: string, canEditPlan: boolean): Promise<ShareState> {
  if (!(await getMember())) return { ok: false, message: "Nejsi přihlášený." };
  if (!isShareTokenFormat(token)) return { ok: false, message: "Neplatný odkaz." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("share_links")
    .update({ can_edit_plan: canEditPlan })
    .eq("token", token)
    .is("revoked_at", null);
  if (error && missingColumn(error.message)) return { ok: false, message: MIGRATION_HINT };
  if (error) return { ok: false, message: `Změna selhala: ${error.message}` };
  revalidatePath("/settings");
  return { ok: true, message: canEditPlan ? "Trenér teď může upravovat plán." : "Odkaz je zase jen pro čtení." };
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

export type RecoveryLinkState = { ok: true; link: string; email: string } | { ok: false; message: string } | null;

/**
 * Owner only: a one-time sign-in link for a friend who forgot the password (Supabase e-mail does not reach
 * friends). generateLink sends no e-mail; the owner copies the link and passes it on. The friend then sets
 * a new password in Profil.
 */
export async function createRecoveryLink(_prev: RecoveryLinkState, form: FormData): Promise<RecoveryLinkState> {
  const m = await getMember();
  if (!m?.isOwner) return { ok: false, message: "Odkaz pro obnovu hesla vytváří jen vlastník." };
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!email.includes("@") || email.length > 200) return { ok: false, message: "Zadej e-mail, se kterým se kamarád registroval." };

  const { data, error } = await createAdminClient().auth.admin.generateLink({ type: "recovery", email });
  if (error || !data?.properties?.hashed_token) {
    if (error) console.error("recovery link:", error.status, error.code);
    return { ok: false, message: error ? recoveryErrorMessage(error) : "Odkaz se nepodařilo vytvořit. Zkus to znovu." };
  }
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return { ok: false, message: "Odkaz se nepodařilo vytvořit. Zkus to znovu." };
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return { ok: true, email, link: recoveryLink(`${proto}://${host}`, data.properties.hashed_token) };
}

export type WorkCalendarState = { ok: boolean; message: string } | null;

/** Connect the work calendar: check that Google returns a calendar, then store the address encrypted. */
export async function connectWorkCalendar(_prev: WorkCalendarState, form: FormData): Promise<WorkCalendarState> {
  const m = await getMember();
  if (!m) return { ok: false, message: "Nejsi přihlášený." };
  const url = normalizeCalendarUrl(form.get("url"));
  if (!url) {
    return {
      ok: false,
      message: "Tohle není adresa Google kalendáře ve formátu iCal. Zkopíruj „Tajnou adresu ve formátu iCal“ (končí na .ics).",
    };
  }
  const test = await fetchCalendar(url, { fresh: true });
  if (!test.ok) return { ok: false, message: test.message };
  const err = await saveWorkCalendar(m.supabase, url, form.get("show_to_coach") === "on");
  if (err) return { ok: false, message: err };
  const today = pragueToday();
  const upcoming = shiftsInRange(test.ics, today, addDays(today, 30)).length;
  revalidatePath("/settings");
  revalidatePath("/");
  const hint = isSecretAddress(url) ? "" : " Pozor: je to veřejná adresa, funguje jen u kalendáře sdíleného veřejně.";
  return { ok: true, message: `Pracovní kalendář je propojený. V příštích 30 dnech v něm je ${upcoming} ${upcoming === 1 ? "záznam" : upcoming >= 2 && upcoming <= 4 ? "záznamy" : "záznamů"}.${hint}` };
}

export async function setWorkCalendarCoachAction(showToCoach: boolean): Promise<WorkCalendarState> {
  const m = await getMember();
  if (!m) return { ok: false, message: "Nejsi přihlášený." };
  const err = await setWorkCalendarCoach(m.supabase, m.userId, showToCoach);
  if (err) return { ok: false, message: err };
  revalidatePath("/settings");
  return { ok: true, message: showToCoach ? "Trenér uvidí směny v kalendáři." : "Trenér směny neuvidí." };
}

export async function disconnectWorkCalendar(): Promise<WorkCalendarState> {
  const m = await getMember();
  if (!m) return { ok: false, message: "Nejsi přihlášený." };
  const err = await deleteWorkCalendar(m.supabase, m.userId);
  if (err) return { ok: false, message: err };
  revalidatePath("/settings");
  revalidatePath("/");
  return { ok: true, message: "Pracovní kalendář je odpojený. Adresa se smazala." };
}
