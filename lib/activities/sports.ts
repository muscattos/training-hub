/** Czech labels for FIT sport / sub-sport values shown in the UI. */
const SPORT_LABELS: Record<string, string> = {
  running: "Běh",
  cycling: "Cyklistika",
  hiking: "Turistika",
  walking: "Chůze",
  swimming: "Plavání",
  training: "Trénink",
  fitnessEquipment: "Fitness",
  generic: "Aktivita",
};

const SUB_SPORT_LABELS: Record<string, string> = {
  trail: "Trailový běh",
  treadmill: "Běh na pásu",
  track: "Běh na dráze",
  mountain: "MTB",
  road: "Silniční kolo",
  strengthTraining: "Posilovna",
  cardioTraining: "Kardio",
  indoorCycling: "Indoor kolo",
};

export function sportLabel(sport: string, subSport?: string | null): string {
  if (subSport && SUB_SPORT_LABELS[subSport]) return SUB_SPORT_LABELS[subSport];
  return SPORT_LABELS[sport] ?? sport;
}
