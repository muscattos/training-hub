"use server";

import { revalidatePath } from "next/cache";
import { getOwnerCheck } from "@/lib/auth";
import { isIsoDay } from "@/lib/calendar/dates";
import { parseCheckinForm } from "@/lib/checkin/form";
import { createClient } from "@/lib/supabase/server";

export type CheckinActionState = { ok: boolean; errors: string[]; savedAt?: number } | null;

async function ownerClient() {
  if ((await getOwnerCheck()).status !== "owner") return null;
  return createClient();
}

function revalidate() {
  revalidatePath("/checkin");
  revalidatePath("/");
  revalidatePath("/calendar");
}

/** Create or overwrite the check-in of one day (one row per date). */
export async function saveCheckin(_prev: CheckinActionState, form: FormData): Promise<CheckinActionState> {
  const parsed = parseCheckinForm(form);
  if (!parsed.value) return { ok: false, errors: parsed.errors };
  const supabase = await ownerClient();
  if (!supabase) return { ok: false, errors: ["Jen pro majitele."] };
  const { error } = await supabase.from("daily_checkins").upsert(parsed.value, { onConflict: "date" });
  if (error) return { ok: false, errors: [`Uložení selhalo: ${error.message}`] };
  revalidate();
  return { ok: true, errors: [], savedAt: Date.now() };
}

export async function deleteCheckin(date: string): Promise<CheckinActionState> {
  if (!isIsoDay(date)) return { ok: false, errors: ["Neplatné datum."] };
  const supabase = await ownerClient();
  if (!supabase) return { ok: false, errors: ["Jen pro majitele."] };
  const { error } = await supabase.from("daily_checkins").delete().eq("date", date);
  if (error) return { ok: false, errors: [`Smazání selhalo: ${error.message}`] };
  revalidate();
  return { ok: true, errors: [] };
}
