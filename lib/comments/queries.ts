import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ActivityComment } from "./comments";

/** All comments of one activity, oldest first (chat order). */
export async function listComments(supabase: SupabaseClient, activityId: string): Promise<ActivityComment[]> {
  const { data, error } = await supabase
    .from("activity_comments")
    .select("id, activity_id, author, body, created_at")
    .eq("activity_id", activityId)
    .order("created_at");
  if (error) throw new Error(`Failed to load comments: ${error.message}`);
  return (data ?? []) as ActivityComment[];
}

/**
 * Comment count per activity id. Never throws: a missing count only hides the
 * badge, it must not break the list or calendar.
 */
export async function commentCounts(supabase: SupabaseClient, activityIds: string[]): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (activityIds.length === 0) return counts;
  const { data, error } = await supabase.from("activity_comments").select("activity_id").in("activity_id", activityIds);
  if (error) return counts;
  for (const row of data ?? []) {
    const id = (row as { activity_id: string }).activity_id;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}
