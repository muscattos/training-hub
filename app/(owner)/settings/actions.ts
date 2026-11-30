"use server";

import { revalidatePath } from "next/cache";
import { parseSettingsForm } from "@/lib/settings/athlete";
import { createClient } from "@/lib/supabase/server";
import { getOwnerCheck } from "@/lib/auth";
import { runGarminSync, testGarminConnection } from "@/lib/garmin/sync";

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

/** Pull new activities from Garmin now (at most 10 per click). */
export async function syncGarminNow(): Promise<GarminActionState> {
  const key = garminKey();
  if (!key) return { ok: false, message: NO_KEY };
  if ((await getOwnerCheck()).status !== "owner") return { ok: false, message: "Jen pro majitele." };
  const supabase = await createClient();

  const r = await runGarminSync(supabase, key);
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
