import { describe, expect, it } from "vitest";
import { SEED_EXERCISES } from "./seed-data";
import { seedSql } from "./seed-sql";
import { validateExercise } from "./validate";

describe("built-in exercise seed", () => {
  it("has unique slugs and names", () => {
    const slugs = SEED_EXERCISES.map((e) => e.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    const names = SEED_EXERCISES.map((e) => e.name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
  });

  it.each(SEED_EXERCISES.map((e) => [e.slug, e] as const))("%s passes the same validation as the editor", (_slug, e) => {
    const r = validateExercise({ ...e, steps: e.steps.join("\n"), cues: (e.cues ?? []).join("\n"), common_errors: (e.common_errors ?? []).join("\n") });
    if (!r.ok) throw new Error(JSON.stringify(r.errors));
    // nothing was dropped by validation (unknown muscle/equipment keys would disappear silently)
    expect(r.value.primary_muscles).toEqual(e.primary_muscles);
    expect(r.value.secondary_muscles).toEqual(e.secondary_muscles ?? []);
    expect(r.value.equipment).toEqual(e.equipment);
    expect(e.description, "every built-in exercise has a description").toBeTruthy();
    expect(e.steps.length).toBeGreaterThan(0);
  });

  it("escapes quotes in SQL", () => {
    const sql = seedSql([{ ...SEED_EXERCISES[0], name: "Farmer's walk" }]);
    expect(sql).toContain("'Farmer''s walk'");
  });

  // `npm run seed:exercises` runs this with -u and rewrites the file.
  it("supabase/seed/exercises.sql is up to date", async () => {
    await expect(seedSql(SEED_EXERCISES)).toMatchFileSnapshot("../../supabase/seed/exercises.sql");
  });
});
