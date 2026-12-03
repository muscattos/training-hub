import type { Equipment, Level, Muscle, Pattern, Visibility } from "./vocab";

/** What a person types in the editor (and what the seed file contains). */
export type ExerciseInput = {
  name: string;
  name_en: string | null;
  pattern: Pattern;
  primary_muscles: Muscle[];
  secondary_muscles: Muscle[];
  equipment: Equipment[];
  level: Level;
  unilateral: boolean;
  description: string | null; // what it is and what it is good for
  setup: string | null;
  steps: string[];
  cues: string[];
  common_errors: string[];
  video_url: string | null;
  visibility: Visibility;
};

/** A row of public.exercises. owner_id null = built-in library, read-only for everyone. */
export type ExerciseRow = ExerciseInput & {
  id: string;
  owner_id: string | null;
  slug: string | null;
  forked_from: string | null;
  created_at: string;
  updated_at: string;
};

/** Seed entries have a stable slug so the seed SQL can be run again without duplicates. */
export type SeedExercise = Omit<ExerciseInput, "visibility" | "name_en" | "video_url" | "secondary_muscles" | "cues" | "common_errors" | "setup" | "unilateral"> &
  Partial<Pick<ExerciseInput, "name_en" | "secondary_muscles" | "cues" | "common_errors" | "setup" | "unilateral">> & { slug: string };
