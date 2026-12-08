import { ACTIVITY_TYPES, isActivityType, type ActivityType } from "@/lib/activities/activity-type";
import { SERIES } from "@/lib/design/palette";

/**
 * One vocabulary for plan and reality: planned workouts store an ActivityType key as `sport`,
 * activities map to one through their manual type or the watch's sport. Pairing compares these.
 */
export function activityCategory(a: { activity_type?: string | null; sport: string; sub_sport?: string | null }): ActivityType {
  if (isActivityType(a.activity_type)) return a.activity_type;
  const sub = a.sub_sport ?? "";
  switch (a.sport) {
    case "running":
      return sub === "trail" ? "trail_running" : "running";
    case "cycling":
      return sub === "mountain" ? "mtb" : "cycling";
    case "hiking":
      return "hiking";
    case "walking":
      return "walking";
    case "training":
    case "fitnessEquipment":
      return sub === "strengthTraining" ? "strength" : "other";
    default:
      return "other";
  }
}

/** Plan sports that are not activity types (program session kinds). */
const EXTRA_LABELS: Record<string, string> = { mobility: "Mobilita", "mobility-micro": "Mobilita" };

export function categoryLabel(c: string): string {
  return isActivityType(c) ? ACTIVITY_TYPES[c] : (EXTRA_LABELS[c] ?? c);
}

/** Colour per category, from the validated categorical order (lib/design/palette.ts). Works on both themes. */
export const CATEGORY_COLORS: Record<ActivityType, string> = {
  running: SERIES.blue,
  trail_running: SERIES.aqua,
  rucking: SERIES.yellow,
  hiking: SERIES.green,
  walking: SERIES.magenta,
  karate: SERIES.red,
  strength: SERIES.violet,
  cycling: SERIES.orange,
  mtb: SERIES.orange,
  other: SERIES.gray,
};

export function categoryColor(c: string): string {
  return isActivityType(c) ? CATEGORY_COLORS[c] : CATEGORY_COLORS.other;
}
