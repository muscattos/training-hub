"use server";

import { revalidatePath } from "next/cache";
import { parseActivityDetailsForm } from "@/lib/activities/details-form";
import { createClient } from "@/lib/supabase/server";

export type DetailsState = { ok: boolean; errors: string[] };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Save type, rucking load and free properties of one activity. RLS limits writes to the owner. */
export async function saveActivityDetails(activityId: string, _prev: DetailsState, form: FormData): Promise<DetailsState> {
  if (!UUID_RE.test(activityId)) return { ok: false, errors: ["Neplatné ID aktivity."] };
  const parsed = parseActivityDetailsForm(form);
  if (!parsed.value) return { ok: false, errors: parsed.errors };

  const supabase = await createClient();
  const { error } = await supabase.from("activities").update(parsed.value).eq("id", activityId);
  if (error) return { ok: false, errors: [`Uložení selhalo: ${error.message}`] };

  revalidatePath(`/activity/${activityId}`);
  revalidatePath("/activities");
  revalidatePath("/");
  return { ok: true, errors: [] };
}
