"use server";

import { revalidatePath } from "next/cache";
import { COACH_COMMENTS_PER_HOUR, parseCommentBody, type CommentState } from "@/lib/comments/comments";
import { resolveShare } from "@/lib/share/resolve";
import { createAdminClient } from "@/lib/supabase/admin";
import { scopeToUser } from "@/lib/supabase/scoped";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The only write the shared view can do: add a comment as the coach.
 * The token is checked against active share links on every call, the author is
 * fixed to "coach", and each link is rate limited.
 */
export async function addCoachComment(
  token: string,
  activityId: string,
  _prev: CommentState,
  form: FormData,
): Promise<CommentState> {
  const fail = (error: string): CommentState => ({ ok: false, error, sentAt: 0 });
  const share = await resolveShare(token);
  if (!share) return fail("Odkaz už neplatí.");
  if (!UUID_RE.test(activityId)) return fail("Neplatné ID aktivity.");
  const parsed = parseCommentBody(form.get("body"));
  if ("error" in parsed) return fail(parsed.error);

  const { supabase } = share;
  const { data: activity } = await supabase.from("activities").select("id").eq("id", activityId).maybeSingle();
  if (!activity) return fail("Aktivita neexistuje.");

  const hourAgo = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await supabase
    .from("activity_comments")
    .select("id", { count: "exact", head: true })
    .eq("share_token", token)
    .gte("created_at", hourAgo);
  if ((count ?? 0) >= COACH_COMMENTS_PER_HOUR) return fail("Moc komentářů za poslední hodinu, zkus to později.");

  // The only write: a client limited to the link owner's rows (user_id also comes from the activity, see the migration).
  const { error } = await scopeToUser(createAdminClient(), share.userId)
    .from("activity_comments")
    .insert({ activity_id: activityId, author: "coach", body: parsed.body, share_token: token });
  if (error) return fail("Odeslání selhalo, zkus to znovu.");

  revalidatePath(`/s/${token}/activity/${activityId}`);
  revalidatePath(`/s/${token}`);
  return { ok: true, error: null, sentAt: Date.now() };
}
