/**
 * Controlled vocabularies for the exercise library.
 *
 * Values are stored in English (stable keys in the database), labels are Czech (UI).
 * The database only checks shapes and lengths, so a new value here needs no migration.
 */

export const PATTERNS = {
  squat: "Dřep",
  hinge: "Hinge (kyčelní záklon)",
  lunge: "Výpad / jednonož",
  push_h: "Tlak vodorovně",
  push_v: "Tlak nad hlavu",
  pull_h: "Přítah vodorovně",
  pull_v: "Přítah svisle",
  carry: "Nošení",
  core: "Trup (stabilita)",
  rotation: "Rotace",
  plyo: "Skoky a plyometrie",
  isolation: "Izolovaný cvik",
  mobility: "Mobilita",
  conditioning: "Kondice",
} as const;
export type Pattern = keyof typeof PATTERNS;

export const MUSCLES = {
  chest: "Prsa",
  front_delts: "Přední deltoidy",
  side_delts: "Boční deltoidy",
  rear_delts: "Zadní deltoidy",
  triceps: "Triceps",
  biceps: "Biceps",
  forearms: "Předloktí",
  traps: "Trapézy",
  upper_back: "Horní záda",
  lats: "Široký sval zádový",
  lower_back: "Vzpřimovače",
  abs: "Přímý sval břišní",
  obliques: "Šikmé břišní",
  glutes: "Hýždě",
  glute_med: "Střední hýžďový",
  hip_flexors: "Flexory kyčle",
  adductors: "Přitahovače",
  quads: "Čtyřhlavý stehenní",
  hamstrings: "Hamstringy",
  calves: "Lýtka",
  tibialis: "Holeň",
} as const;
export type Muscle = keyof typeof MUSCLES;

export const EQUIPMENT = {
  bodyweight: "Vlastní váha",
  barbell: "Velká činka",
  trap_bar: "Trap bar",
  dumbbell: "Jednoručky",
  kettlebell: "Kettlebell",
  band: "Guma",
  cable: "Kladka",
  machine: "Stroj",
  bench: "Lavička",
  pullup_bar: "Hrazda",
  rings: "Kruhy / TRX",
  box: "Bedna",
  medball: "Medicinbal",
  sled: "Saně",
  landmine: "Landmine",
  ab_wheel: "Kolečko",
  plate: "Kotouč",
} as const;
export type Equipment = keyof typeof EQUIPMENT;

export const LEVELS = { beginner: "Začátečník", intermediate: "Pokročilý", advanced: "Expert" } as const;
export type Level = keyof typeof LEVELS;

export const VISIBILITY = { private: "Jen já", public: "Veřejný" } as const;
export type Visibility = keyof typeof VISIBILITY;

/** Typed label lookup that falls back to the raw value (old or unknown keys still display). */
export function label<T extends Record<string, string>>(map: T, key: string): string {
  return (map as Record<string, string>)[key] ?? key;
}
