/** Manual activity types the owner can set on top of the watch's sport. */
export const ACTIVITY_TYPES = {
  rucking: "Rucking",
  running: "Běh",
  trail_running: "Trailový běh",
  hiking: "Turistika",
  walking: "Chůze",
  karate: "Karate",
  strength: "Posilovna",
  cycling: "Cyklistika",
  mtb: "MTB",
  other: "Jiné",
} as const;

export type ActivityType = keyof typeof ACTIVITY_TYPES;

export function isActivityType(v: unknown): v is ActivityType {
  return typeof v === "string" && v in ACTIVITY_TYPES;
}

/** Terrain factor η from Pandolf et al. (1977). */
export const TERRAINS = {
  asphalt: { label: "Asfalt / beton", factor: 1.0 },
  dirt_road: { label: "Polní nebo lesní cesta", factor: 1.1 },
  light_brush: { label: "Pěšina, lehký porost", factor: 1.2 },
  heavy_brush: { label: "Hustý porost", factor: 1.5 },
  swamp: { label: "Bažina", factor: 1.8 },
  sand: { label: "Sypký písek", factor: 2.1 },
} as const;

export type Terrain = keyof typeof TERRAINS;

export function isTerrain(v: unknown): v is Terrain {
  return typeof v === "string" && v in TERRAINS;
}

/** UI label: the manual type when set, otherwise the watch's sport. */
export function activityLabel(
  a: { activity_type?: string | null; sport: string; sub_sport?: string | null },
  watchLabel: (sport: string, subSport?: string | null) => string,
): string {
  if (a.activity_type && isActivityType(a.activity_type)) return ACTIVITY_TYPES[a.activity_type];
  return watchLabel(a.sport, a.sub_sport);
}
