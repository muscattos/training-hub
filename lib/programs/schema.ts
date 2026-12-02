/**
 * Column contract of the program workbook (docs/PROGRAM-DATA-SCHEMA.md, schema_version 1).
 * Sheet and column names are binding; this file is the single place that lists them.
 */

export const SCHEMA_VERSION = 1;

export const WEEK_TYPES = ["build", "deload", "test", "taper"] as const;
export const SESSION_KINDS = ["strength", "mobility", "mobility-micro", "gpp", "ruck", "test"] as const;
export const DAYS = ["Po", "Út", "St", "Čt", "Pá", "So", "Ne"] as const;
export const BLOCKS = ["warmup", "knee-prep", "main", "accessory", "gpp", "mobility", "cooldown"] as const;
export const SIDES = ["both", "each", "left", "right"] as const;
export const EVIDENCE = ["Silné", "Střední", "Slabé", "Praxe", "Experimentální"] as const;
export const CATEGORIES = [
  "squat",
  "hinge",
  "pull",
  "push",
  "carry",
  "core",
  "plyo",
  "mobility",
  "locomotion",
  "prehab",
  "test",
] as const;
export const BETTER = ["higher", "lower"] as const;

/** Blocks whose exercises must have exactly 5 alternatives. */
export const BLOCKS_WITH_ALTERNATIVES: readonly string[] = ["main", "accessory", "gpp"];

export type ColumnKind =
  | { type: "id" } // lowercase slug: a-z, 0-9, dashes
  | { type: "key" } // free identifier (R73, G0, DOI…)
  | { type: "text" }
  | { type: "int"; min?: number; max?: number }
  | { type: "num" }
  | { type: "date" }
  | { type: "gate" } // G0…G3
  | { type: "enum"; values: readonly string[] };

export type ColumnSpec = { name: string; required: boolean } & ColumnKind;

const id = (name: string, required = true): ColumnSpec => ({ name, required, type: "id" });
const text = (name: string, required = false): ColumnSpec => ({ name, required, type: "text" });
const int = (name: string, required: boolean, min?: number, max?: number): ColumnSpec => ({
  name,
  required,
  type: "int",
  min,
  max,
});
const date = (name: string, required = true): ColumnSpec => ({ name, required, type: "date" });
const oneOf = (name: string, values: readonly string[], required = true): ColumnSpec => ({
  name,
  required,
  type: "enum",
  values,
});

export const SHEETS = {
  Phases: [id("phase_id"), text("name", true), int("week_from", true, 1), int("week_to", true, 1), text("goal"), text("notes")],
  Weeks: [
    int("week_no", true, 1),
    date("start_date"),
    id("phase_id"),
    oneOf("type", WEEK_TYPES),
    text("focus"),
    text("ruck_plan"),
    text("notes"),
  ],
  Sessions: [
    id("session_id"),
    int("week_no", true, 1),
    oneOf("day", DAYS),
    date("date"),
    oneOf("kind", SESSION_KINDS),
    text("title", true),
    int("duration_min", false, 0, 600),
    { name: "gate_required", required: false, type: "gate" },
    text("notes"),
  ],
  SessionItems: [
    id("session_id"),
    int("order", true, 1),
    oneOf("block", BLOCKS),
    text("superset"),
    id("exercise_id"),
    int("sets", true, 1, 50),
    text("reps", true),
    text("load"),
    text("tempo"),
    int("rest_s", false, 0, 3600),
    oneOf("side", SIDES, false),
    oneOf("evidence", EVIDENCE, false),
    text("note"),
  ],
  Exercises: [
    id("exercise_id"),
    text("name_cs", true),
    text("name_en"),
    oneOf("category", CATEGORIES),
    text("equipment"),
    text("what"),
    text("purpose"),
    text("setup"),
    text("execution"),
    text("cues"),
    text("common_errors"),
    text("knee_notes"),
    id("regression_id", false),
    id("progression_id", false),
    text("video_url"),
    text("sources"),
  ],
  Alternatives: [id("exercise_id"), int("rank", true, 1, 5), id("alt_exercise_id"), text("equipment"), text("when")],
  Tests: [
    id("test_id"),
    text("name", true),
    text("protocol"),
    text("unit"),
    oneOf("better", BETTER),
    { name: "target_c1", required: false, type: "num" },
    { name: "target_c2", required: false, type: "num" },
    { name: "target_c3", required: false, type: "num" },
    { name: "target_c4", required: false, type: "num" },
    { name: "norm_spec_l1", required: false, type: "num" },
    { name: "norm_annual", required: false, type: "num" },
  ],
  Gates: [{ name: "gate_id", required: true, type: "gate" }, text("unlocks"), text("criteria"), text("evidence")],
  Sources: [{ name: "source_id", required: true, type: "key" }, text("citation"), text("url"), text("evidence_rating")],
} satisfies Record<string, ColumnSpec[]>;

export type SheetName = keyof typeof SHEETS | "Meta";

export const META_KEYS = {
  schema_version: { required: true },
  program_id: { required: true },
  title: { required: true },
  start_date: { required: true },
  target_date: { required: false },
  version_note: { required: false },
} as const;
