import { ACTIVITY_TYPES, isActivityType, type ActivityType } from "@/lib/activities/activity-type";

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

export function categoryLabel(c: string): string {
  return isActivityType(c) ? ACTIVITY_TYPES[c] : c;
}

/** Colour per category (works on light and dark backgrounds). */
export const CATEGORY_COLORS: Record<ActivityType, string> = {
  running: "#2563eb",
  trail_running: "#0d9488",
  rucking: "#a16207",
  hiking: "#65a30d",
  walking: "#84cc16",
  karate: "#dc2626",
  strength: "#7c3aed",
  cycling: "#ea580c",
  mtb: "#c2410c",
  other: "#64748b",
};

export function categoryColor(c: string): string {
  return isActivityType(c) ? CATEGORY_COLORS[c] : CATEGORY_COLORS.other;
}
