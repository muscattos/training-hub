"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { loadSession } from "@/lib/sessions/db";
import { validateSession } from "@/lib/sessions/validate";
import { createClient } from "@/lib/supabase/server";

export type SessionFormState = { errors: Record<string, string>; message?: string } | null;

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  return userId ? { supabase, userId } : null;
}

/**
 * Create (id null) or update a session. The editor sends the whole session as plain data
 * (not FormData), because the item list is dynamic; validation still happens here on the server.
 */
export async function saveSession(id: string | null, raw: object): Promise<SessionFormState> {
  const s = await session();
  if (!s) return { errors: {}, message: "Nejsi přihlášený." };
  const v = validateSession(raw as Record<string, unknown>);
  if (!v.ok) return { errors: v.errors, message: "Oprav zvýrazněná pole." };

  const query = id
    ? s.supabase.from("session_templates").update(v.value).eq("id", id).eq("owner_id", s.userId).select("id").maybeSingle()
    : s.supabase.from("session_templates").insert({ ...v.value, owner_id: s.userId }).select("id").single();
  const { data, error } = await query;
  if (error) return { errors: {}, message: `Uložení selhalo: ${error.message}` };
  if (!data) return { errors: {}, message: "Jednotka nepatří tobě, nejde upravit. Zkopíruj si ji." };

  revalidatePath("/sessions");
  redirect(`/sessions/${data.id}`);
}

/** Duplicate an own session, or copy someone's public one, and open the editor on the copy. */
export async function duplicateSession(id: string) {
  const s = await session();
  if (!s) redirect("/login");
  const original = await loadSession(s.supabase, id);
  if (!original) redirect("/sessions");
  const own = original.owner_id === s.userId;
  const { data, error } = await s.supabase
    .from("session_templates")
    .insert({
      owner_id: s.userId,
      title: `${original.title} (${own ? "kopie" : "převzato"})`.slice(0, 120),
      kind: original.kind,
      description: original.description,
      duration_min: original.duration_min,
      items: original.items,
      visibility: "private",
      forked_from: own ? original.forked_from : original.id, // own duplicates don't count as community copies
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  revalidatePath("/sessions");
  redirect(`/sessions/${data.id}/edit`);
}

export async function deleteSession(id: string) {
  const s = await session();
  if (!s) redirect("/login");
  const { error } = await s.supabase.from("session_templates").delete().eq("id", id).eq("owner_id", s.userId);
  if (error) throw new Error(error.message);
  revalidatePath("/sessions");
  redirect("/sessions");
}
