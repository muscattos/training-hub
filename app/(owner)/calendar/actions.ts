"use server";

import { revalidatePath } from "next/cache";
import { getOwnerCheck } from "@/lib/auth";
import { isIsoDay } from "@/lib/calendar/dates";
import { isUuid, parsePlanForm } from "@/lib/plan/form";
import { createClient } from "@/lib/supabase/server";

export type PlanActionState = { ok: boolean; errors: string[] } | null;

async function ownerClient() {
  if ((await getOwnerCheck()).status !== "owner") return null;
  return createClient();
}

/** Create or update a planned workout. */
export async function savePlannedWorkout(_prev: PlanActionState, form: FormData): Promise<PlanActionState> {
  const parsed = parsePlanForm(form);
  if (!parsed.value) return { ok: false, errors: parsed.errors };
  const supabase = await ownerClient();
  if (!supabase) return { ok: false, errors: ["Jen pro majitele."] };

  const { id, ...row } = parsed.value;
  const { error } = id
    ? await supabase.from("planned_workouts").update(row).eq("id", id)
    : await supabase.from("planned_workouts").insert({ ...row, source: "manual" });
  if (error) return { ok: false, errors: [`Uložení selhalo: ${error.message}`] };
  revalidatePath("/calendar");
  return { ok: true, errors: [] };
}

export async function deletePlannedWorkout(id: string): Promise<PlanActionState> {
  if (!isUuid(id)) return { ok: false, errors: ["Neplatné ID."] };
  const supabase = await ownerClient();
  if (!supabase) return { ok: false, errors: ["Jen pro majitele."] };
  // activities.planned_workout_id is "on delete set null", so paired activities stay.
  const { error } = await supabase.from("planned_workouts").delete().eq("id", id);
  if (error) return { ok: false, errors: [`Smazání selhalo: ${error.message}`] };
  revalidatePath("/calendar");
  return { ok: true, errors: [] };
}

/** Drag & drop: move a planned workout to another day. */
export async function movePlannedWorkout(id: string, date: string): Promise<PlanActionState> {
  if (!isUuid(id) || !isIsoDay(date)) return { ok: false, errors: ["Neplatný požadavek."] };
  const supabase = await ownerClient();
  if (!supabase) return { ok: false, errors: ["Jen pro majitele."] };
  const { error } = await supabase.from("planned_workouts").update({ date }).eq("id", id);
  if (error) return { ok: false, errors: [`Přesun selhal: ${error.message}`] };
  return { ok: true, errors: [] };
}
