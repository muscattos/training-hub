import type { SupabaseClient } from "@supabase/supabase-js";
import { isMissingTable } from "@/lib/programs/db";
import type { SessionRow } from "./model";

const COLUMNS = "id, owner_id, title, kind, description, duration_min, items, visibility, forked_from, created_at, updated_at";

export type SessionsResult = { sessions: SessionRow[]; error: null } | { sessions: []; error: "missing_table" | string };

/** The user's own sessions, most recently edited first. */
export async function loadMySessions(supabase: SupabaseClient, userId: string): Promise<SessionsResult> {
  const { data, error } = await supabase.from("session_templates").select(COLUMNS).eq("owner_id", userId).order("updated_at", { ascending: false }).limit(500);
  if (error) return { sessions: [], error: isMissingTable(error.message) ? "missing_table" : error.message };
  return { sessions: (data ?? []) as SessionRow[], error: null };
}

export async function loadSession(supabase: SupabaseClient, id: string): Promise<SessionRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await supabase.from("session_templates").select(COLUMNS).eq("id", id).maybeSingle();
  return (data as SessionRow | null) ?? null;
}

/** Slim exercise list for the picker in the session editor. */
export type PickerExercise = { id: string; name: string; name_en: string | null; pattern: string; primary_muscles: string[]; equipment: string[] };

export async function loadPickerExercises(supabase: SupabaseClient): Promise<PickerExercise[]> {
  const { data } = await supabase.from("exercises").select("id, name, name_en, pattern, primary_muscles, equipment").order("name").limit(5000);
  return (data ?? []) as PickerExercise[];
}
