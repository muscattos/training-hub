"use server";

import { revalidatePath } from "next/cache";
import { parseCommentBody, type CommentState } from "@/lib/comments/comments";
import { createClient } from "@/lib/supabase/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function revalidate(activityId: string) {
  revalidatePath(`/activity/${activityId}`);
  revalidatePath("/activities");
  revalidatePath("/");
}

/** Owner adds a comment. RLS limits the insert to the owner. */
export async function addOwnerComment(activityId: string, _prev: CommentState, form: FormData): Promise<CommentState> {
  if (!UUID_RE.test(activityId)) return { ok: false, error: "Neplatné ID aktivity.", sentAt: 0 };
  const parsed = parseCommentBody(form.get("body"));
  if ("error" in parsed) return { ok: false, error: parsed.error, sentAt: 0 };

  const supabase = await createClient();
  const { error } = await supabase
    .from("activity_comments")
    .insert({ activity_id: activityId, author: "owner", body: parsed.body });
  if (error) return { ok: false, error: `Odeslání selhalo: ${error.message}`, sentAt: 0 };
  revalidate(activityId);
  return { ok: true, error: null, sentAt: Date.now() };
}

/** Owner deletes any comment (own or the coach's). RLS limits this to the owner. */
export async function deleteComment(activityId: string, commentId: string): Promise<{ error: string | null }> {
  if (!UUID_RE.test(activityId) || !UUID_RE.test(commentId)) return { error: "Neplatné ID." };
  const supabase = await createClient();
  const { error } = await supabase.from("activity_comments").delete().eq("id", commentId).eq("activity_id", activityId);
  if (error) return { error: `Smazání selhalo: ${error.message}` };
  revalidate(activityId);
  return { error: null };
}
