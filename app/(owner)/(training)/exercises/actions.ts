"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { copyOf, loadExercise } from "@/lib/exercises/db";
import { formToRaw, validateExercise } from "@/lib/exercises/validate";
import { createClient } from "@/lib/supabase/server";

export type ExerciseFormState = { errors: Record<string, string>; message?: string } | null;

/** Signed-in user or null. Ownership itself is enforced by RLS (owner_id = auth.uid()). */
async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  return userId ? { supabase, userId } : null;
}

/** Create (id null) or update an own exercise, then open its detail. */
export async function saveExercise(id: string | null, _prev: ExerciseFormState, form: FormData): Promise<ExerciseFormState> {
  const s = await session();
  if (!s) return { errors: {}, message: "Nejsi přihlášený." };
  const v = validateExercise(formToRaw(form));
  if (!v.ok) return { errors: v.errors, message: "Oprav zvýrazněná pole." };

  const query = id
    ? s.supabase.from("exercises").update(v.value).eq("id", id).eq("owner_id", s.userId).select("id").maybeSingle()
    : s.supabase.from("exercises").insert({ ...v.value, owner_id: s.userId }).select("id").single();
  const { data, error } = await query;
  if (error) return { errors: {}, message: `Uložení selhalo: ${error.message}` };
  if (!data) return { errors: {}, message: "Cvik nepatří tobě, nejde upravit. Zkopíruj si ho." };

  revalidatePath("/exercises");
  redirect(`/exercises/${data.id}`);
}

/** Copy a built-in or public exercise into the user's library and open the editor on the copy. */
export async function copyExercise(id: string) {
  const s = await session();
  if (!s) redirect("/login");
  const original = await loadExercise(s.supabase, id);
  if (!original) redirect("/exercises");
  const { data, error } = await s.supabase
    .from("exercises")
    .insert({ ...copyOf(original), name: `${original.name} (kopie)`.slice(0, 120), owner_id: s.userId })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  revalidatePath("/exercises");
  redirect(`/exercises/${data.id}/edit`);
}

/** Delete an own exercise. Copies of it keep existing (forked_from becomes null). */
export async function deleteExercise(id: string) {
  const s = await session();
  if (!s) redirect("/login");
  const { error } = await s.supabase.from("exercises").delete().eq("id", id).eq("owner_id", s.userId);
  if (error) throw new Error(error.message);
  revalidatePath("/exercises");
  redirect("/exercises");
}
