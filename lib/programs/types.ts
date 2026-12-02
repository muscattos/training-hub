/** One imported program workbook (docs/PROGRAM-DATA-SCHEMA.md). Row shapes match the sheets 1:1. */

export type ProgramMeta = {
  schema_version: number;
  program_id: string;
  title: string;
  start_date: string;
  target_date: string | null;
  version_note: string | null;
};

export type Phase = {
  phase_id: string;
  name: string;
  week_from: number;
  week_to: number;
  goal: string | null;
  notes: string | null;
};

export type Week = {
  week_no: number;
  start_date: string;
  phase_id: string;
  type: string;
  focus: string | null;
  ruck_plan: string | null;
  notes: string | null;
};

export type Session = {
  session_id: string;
  week_no: number;
  day: string;
  date: string;
  kind: string;
  title: string;
  duration_min: number | null;
  gate_required: string | null;
  notes: string | null;
};

export type SessionItem = {
  session_id: string;
  order: number;
  block: string;
  superset: string | null;
  exercise_id: string;
  sets: number;
  reps: string;
  load: string | null;
  tempo: string | null;
  rest_s: number | null;
  side: string | null;
  evidence: string | null;
  note: string | null;
};

export type Exercise = {
  exercise_id: string;
  name_cs: string;
  name_en: string | null;
  category: string;
  equipment: string | null;
  what: string | null;
  purpose: string | null;
  setup: string | null;
  execution: string | null;
  cues: string | null;
  common_errors: string | null;
  knee_notes: string | null;
  regression_id: string | null;
  progression_id: string | null;
  video_url: string | null;
  sources: string | null;
};

export type Alternative = {
  exercise_id: string;
  rank: number;
  alt_exercise_id: string;
  equipment: string | null;
  when: string | null;
};

export type ProgramTest = {
  test_id: string;
  name: string;
  protocol: string | null;
  unit: string | null;
  better: string;
  target_c1: number | null;
  target_c2: number | null;
  target_c3: number | null;
  target_c4: number | null;
  norm_spec_l1: number | null;
  norm_annual: number | null;
};

export type Gate = { gate_id: string; unlocks: string | null; criteria: string | null; evidence: string | null };

export type Source = { source_id: string; citation: string | null; url: string | null; evidence_rating: string | null };

export type ProgramData = {
  meta: ProgramMeta;
  phases: Phase[];
  weeks: Week[];
  sessions: Session[];
  items: SessionItem[];
  exercises: Exercise[];
  alternatives: Alternative[];
  tests: ProgramTest[];
  gates: Gate[];
  sources: Source[];
};

/** A validation finding that points at a sheet and (when known) the Excel row number. */
export type Issue = { sheet: string; row: number | null; message: string };
