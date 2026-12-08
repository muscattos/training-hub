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
  crossCountrySkiing: "Běžky",
  alpineSkiing: "Sjezdové lyže",
  snowboarding: "Snowboard",
  snowshoeing: "Sněžnice",
  rowing: "Veslování",
  paddling: "Pádlování",
  kayaking: "Kajak",
  mountaineering: "Horolezectví",
  rockClimbing: "Lezení",
  floorClimbing: "Výstup po schodech",
  inlineSkating: "Inline brusle",
  iceSkating: "Brusle",
  multisport: "Multisport",
  boxing: "Box",
  hiit: "HIIT",
  eBiking: "Elektrokolo",
  soccer: "Fotbal",
  basketball: "Basketbal",
  tennis: "Tenis",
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
  indoorRunning: "Běh v hale",
  indoorRowing: "Veslovací trenažér",
  elliptical: "Eliptický trenažér",
  stairClimbing: "Schodový trenažér",
  yoga: "Jóga",
  pilates: "Pilates",
  skateSkiing: "Běžky bruslení",
  openWater: "Plavání venku",
  lapSwimming: "Plavání v bazénu",
};

/**
 * A FIT value with no Czech label yet ("standUpPaddleboarding") is shown split into words
 * rather than as a raw camelCase key.
 */
function humanize(value: string): string {
  const words = value.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function sportLabel(sport: string, subSport?: string | null): string {
  if (subSport && SUB_SPORT_LABELS[subSport]) return SUB_SPORT_LABELS[subSport];
  return SPORT_LABELS[sport] ?? humanize(sport);
}
