import type { ActivityListRow } from "@/lib/activities/queries";
import { activityCategory } from "@/lib/calendar/category";
import { activityLabel } from "@/lib/activities/activity-type";
import { sportLabel } from "@/lib/activities/sports";

export type ActivitySort = "newest" | "longest" | "farthest";

export type ActivityFilter = {
  /** Free text, matched against name and sport label (case and diacritics insensitive). */
  query: string;
  /** Categories to keep; empty = all. */
  categories: string[];
  /** Only activities from the last N days; null = all. */
  days: number | null;
  sort: ActivitySort;
};

const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Filter and sort the activity list on the client. `now` is injectable for tests. */
export function filterActivities(rows: ActivityListRow[], f: ActivityFilter, now = Date.now()): ActivityListRow[] {
  const q = fold(f.query.trim());
  const since = f.days == null ? null : now - f.days * 86_400_000;
  const out = rows.filter((a) => {
    if (f.categories.length && !f.categories.includes(activityCategory(a))) return false;
    if (since !== null && Date.parse(a.start_time) < since) return false;
    if (q && !fold(`${a.name ?? ""} ${activityLabel(a, sportLabel)}`).includes(q)) return false;
    return true;
  });
  const key: Record<ActivitySort, (a: ActivityListRow) => number> = {
    newest: (a) => Date.parse(a.start_time),
    longest: (a) => a.elapsed_s ?? -1,
    farthest: (a) => a.distance_m ?? -1,
  };
  const k = key[f.sort];
  return out.sort((a, b) => k(b) - k(a));
}

/** Totals for the filtered list. */
export function activityTotals(rows: ActivityListRow[]): { count: number; seconds: number; meters: number } {
  return rows.reduce(
    (t, a) => ({ count: t.count + 1, seconds: t.seconds + (a.elapsed_s ?? 0), meters: t.meters + (a.distance_m ?? 0) }),
    { count: 0, seconds: 0, meters: 0 },
  );
}
