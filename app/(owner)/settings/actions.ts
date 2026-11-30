"use server";

import { revalidatePath } from "next/cache";
import { parseSettingsForm } from "@/lib/settings/athlete";
import { createClient } from "@/lib/supabase/server";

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
