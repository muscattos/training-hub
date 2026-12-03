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

export type RecentComment = { id: string; activity_id: string; body: string; created_at: string; activity_name: string | null };

/** The coach's newest comments since `since` (ISO), for the "Dnes" page. Never throws. */
export async function recentCoachComments(supabase: SupabaseClient, since: string, limit = 3): Promise<RecentComment[]> {
  const { data, error } = await supabase
    .from("activity_comments")
    .select("id, activity_id, body, created_at, activities(name)")
    .eq("author", "coach")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) return [];
  return (data ?? []).map((r) => {
    const a = (r as { activities: { name: string | null } | { name: string | null }[] | null }).activities;
    const act = Array.isArray(a) ? a[0] : a;
    return { id: r.id, activity_id: r.activity_id, body: r.body, created_at: r.created_at, activity_name: act?.name ?? null };
  });
}
