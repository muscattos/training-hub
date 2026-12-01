/**
 * Body map regions for the morning check-in. Shared by the SVG figure (client)
 * and the form validation (server). A region key is "<part>" for central parts
 * or "<part>_l" / "<part>_r" for the athlete's left / right side.
 */

export const TISSUES = ["muscle", "tendon", "joint", "bone"] as const;
export type Tissue = (typeof TISSUES)[number];

export const TISSUE_LABEL: Record<Tissue, string> = {
  muscle: "Sval",
  tendon: "Šlacha",
  joint: "Kloub",
  bone: "Kost",
};

type Gender = "m" | "f" | "n";

export type BodyPart = {
  key: string;
  /** Czech noun phrase, lower case ("přední stehno") */
  noun: string;
  gender: Gender;
  /** false = one central region (head, abdomen…) */
  paired: boolean;
  /** Pre-selected tissue when the region is tapped, saves a tap. */
  tissue: Tissue;
  views: ("front" | "back")[];
};

export const BODY_PARTS: BodyPart[] = [
  { key: "head", noun: "hlava", gender: "f", paired: false, tissue: "bone", views: ["front", "back"] },
  { key: "neck", noun: "krk", gender: "m", paired: false, tissue: "muscle", views: ["front"] },
  { key: "traps", noun: "šíje", gender: "f", paired: false, tissue: "muscle", views: ["back"] },
  { key: "shoulder", noun: "rameno", gender: "n", paired: true, tissue: "joint", views: ["front", "back"] },
  { key: "chest", noun: "prsní sval", gender: "m", paired: true, tissue: "muscle", views: ["front"] },
  { key: "upper_back", noun: "lopatka", gender: "f", paired: true, tissue: "muscle", views: ["back"] },
  { key: "biceps", noun: "biceps", gender: "m", paired: true, tissue: "muscle", views: ["front"] },
  { key: "triceps", noun: "triceps", gender: "m", paired: true, tissue: "muscle", views: ["back"] },
  { key: "elbow", noun: "loket", gender: "m", paired: true, tissue: "joint", views: ["front", "back"] },
  { key: "forearm", noun: "předloktí", gender: "n", paired: true, tissue: "muscle", views: ["front", "back"] },
  { key: "hand", noun: "zápěstí a ruka", gender: "n", paired: true, tissue: "joint", views: ["front", "back"] },
  { key: "abs", noun: "břicho", gender: "n", paired: false, tissue: "muscle", views: ["front"] },
  { key: "lower_back", noun: "bedra", gender: "n", paired: false, tissue: "muscle", views: ["back"] },
  { key: "groin", noun: "tříslo a kyčel", gender: "n", paired: true, tissue: "muscle", views: ["front"] },
  { key: "glute", noun: "hýždě", gender: "f", paired: true, tissue: "muscle", views: ["back"] },
  { key: "quad", noun: "přední stehno", gender: "n", paired: true, tissue: "muscle", views: ["front"] },
  { key: "adductor", noun: "vnitřní stehno", gender: "n", paired: true, tissue: "muscle", views: ["front"] },
  { key: "hamstring", noun: "zadní stehno", gender: "n", paired: true, tissue: "muscle", views: ["back"] },
  { key: "knee", noun: "koleno", gender: "n", paired: true, tissue: "joint", views: ["front"] },
  { key: "knee_back", noun: "podkolení", gender: "n", paired: true, tissue: "tendon", views: ["back"] },
  { key: "shin", noun: "holeň", gender: "f", paired: true, tissue: "bone", views: ["front"] },
  { key: "calf", noun: "lýtko", gender: "n", paired: true, tissue: "muscle", views: ["back"] },
  { key: "ankle", noun: "kotník", gender: "m", paired: true, tissue: "joint", views: ["front"] },
  { key: "achilles", noun: "Achillova šlacha", gender: "f", paired: true, tissue: "tendon", views: ["back"] },
  { key: "foot", noun: "nárt a prsty", gender: "m", paired: true, tissue: "joint", views: ["front"] },
  { key: "heel", noun: "pata a chodidlo", gender: "f", paired: true, tissue: "tendon", views: ["back"] },
];

const PART_BY_KEY = new Map(BODY_PARTS.map((p) => [p.key, p]));

export type Side = "l" | "r";

/** All valid region keys ("head", "knee_l", "knee_r", …). */
export const REGION_KEYS: string[] = BODY_PARTS.flatMap((p) => (p.paired ? [`${p.key}_l`, `${p.key}_r`] : [p.key]));
const REGION_SET = new Set(REGION_KEYS);

export function isRegionKey(v: unknown): v is string {
  return typeof v === "string" && REGION_SET.has(v);
}

export function regionKey(part: string, side: Side | null): string {
  return side ? `${part}_${side}` : part;
}

export function splitRegion(key: string): { part: BodyPart; side: Side | null } | null {
  const m = key.match(/^(.*)_(l|r)$/);
  const part = PART_BY_KEY.get(m ? m[1] : key);
  if (!part) return null;
  if (part.paired !== Boolean(m)) return null;
  return { part, side: m ? (m[2] as Side) : null };
}

const SIDE_ADJ: Record<Side, Record<Gender, string>> = {
  r: { m: "pravý", f: "pravá", n: "pravé" },
  l: { m: "levý", f: "levá", n: "levé" },
};

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Czech label: "Pravé koleno", "Levá Achillova šlacha", "Bedra". */
export function regionLabel(key: string): string {
  const r = splitRegion(key);
  if (!r) return key;
  return capitalize(r.side ? `${SIDE_ADJ[r.side][r.part.gender]} ${r.part.noun}` : r.part.noun);
}

export function defaultTissue(key: string): Tissue {
  return splitRegion(key)?.part.tissue ?? "muscle";
}
