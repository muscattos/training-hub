"use server";

import { revalidatePath } from "next/cache";
import { getMember } from "@/lib/auth";
import { deletePlan, importPlanFile, movePlan, savePlanFromForm, type ImportActionState, type PlanActionState } from "@/lib/plan/mutations";
import { createClient } from "@/lib/supabase/server";

export type { ImportActionState, PlanActionState };

async function memberClient() {
  if (!(await getMember())) return null;
  return createClient();
}

/** Create or update a planned workout. */
export async function savePlannedWorkout(_prev: PlanActionState, form: FormData): Promise<PlanActionState> {
  const supabase = await memberClient();
  if (!supabase) return { ok: false, errors: ["Nejsi přihlášený."] };
  const r = await savePlanFromForm(supabase, form);
  if (r?.ok) revalidatePath("/calendar");
  return r;
}

export async function deletePlannedWorkout(id: string): Promise<PlanActionState> {
  const supabase = await memberClient();
  if (!supabase) return { ok: false, errors: ["Nejsi přihlášený."] };
  const r = await deletePlan(supabase, id);
  if (r?.ok) revalidatePath("/calendar");
  return r;
}

/** Drag & drop: move a planned workout to another day. */
export async function movePlannedWorkout(id: string, date: string): Promise<PlanActionState> {
  const supabase = await memberClient();
  if (!supabase) return { ok: false, errors: ["Nejsi přihlášený."] };
  return movePlan(supabase, id, date);
}

/** Excel/CSV import: "preview" first, then "commit" with the same file (see importPlanFile). */
export async function importPlan(_prev: ImportActionState, form: FormData): Promise<ImportActionState> {
  const supabase = await memberClient();
  if (!supabase) return { stage: "error", message: "Nejsi přihlášený." };
  const r = await importPlanFile(supabase, form);
  if (r?.stage === "done") revalidatePath("/calendar");
  return r;
}
