import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AthleteSettingsRow } from "./athlete";

const COLUMNS = "id, valid_from, hr_max, hr_rest, lthr, threshold_pace_s_per_km, zone_model, zones";

/** All settings versions, newest first. */
export async function listSettings(supabase: SupabaseClient): Promise<AthleteSettingsRow[]> {
  const { data, error } = await supabase.from("athlete_settings").select(COLUMNS).order("valid_from", { ascending: false });
  if (error) throw new Error(`Failed to load athlete settings: ${error.message}`);
  return (data ?? []) as AthleteSettingsRow[];
}
