import { describe, expect, it } from "vitest";
import type { WorkoutItem } from "@/lib/programs/workout";
import { programItemsToSession, sessionKindFor, uniqueProgramSessions, type ProgramSessionRow } from "./from-program";
import { validateSession } from "./validate";

const row = (session_id: string, date: string, title: string, kind = "strength"): ProgramSessionRow => ({ session_id, date, kind, title, duration_min: 30 });

describe("uniqueProgramSessions", () => {
  const rows = [
    row("W1-S1", "2026-12-01", "S1 – Horní S"),
    row("W2-S1", "2026-12-08", "S1 – Horní S"),
    row("W3-S1", "2026-12-15", "S1 – Horní S"),
    row("W1-M1", "2026-12-02", "Mobilní mikroblok A", "mobility-micro"),
    row("W1-M2", "2026-12-01", "Mobilní  mikroblok a", "mobility-micro"),
    row("W4-S1", "2026-12-22", "S1 – Horní S (deload −40 % sérií)"),
  ];

  it("lists each title once with how often it repeats", () => {
    const u = uniqueProgramSessions(rows, "2026-12-09");
    expect(u.map((s) => [s.title, s.count])).toEqual([
      ["Mobilní mikroblok A", 2],
      ["S1 – Horní S", 3],
      ["S1 – Horní S (deload −40 % sérií)", 1],
    ]);
  });

  it("picks the latest occurrence that is already due, otherwise the first upcoming one", () => {
    const u = uniqueProgramSessions(rows, "2026-12-09");
    expect(u.find((s) => s.title === "S1 – Horní S")?.session_id).toBe("W2-S1");
    expect(u.find((s) => s.title.includes("deload"))?.session_id).toBe("W4-S1");
    expect(uniqueProgramSessions(rows, "2026-11-01").find((s) => s.title === "S1 – Horní S")?.session_id).toBe("W1-S1");
  });
});

describe("sessionKindFor", () => {
  it("maps program kinds to editor kinds", () => {
    expect(["strength", "mobility", "mobility-micro", "gpp", "ruck", "test"].map(sessionKindFor)).toEqual([
      "strength",
      "mobility",
      "mobility",
      "conditioning",
      "conditioning",
      "mixed",
    ]);
  });
});

describe("programItemsToSession", () => {
  const it_ = (o: Partial<WorkoutItem>): WorkoutItem => ({
    item_order: 1, block: "main", superset: null, exercise_id: "EX1", sets: 3, reps: "5", load: "80 %", tempo: null, rest_s: 180, side: null, evidence: null, note: null, ...o,
  });

  it("copies the lines with names, joins supersets by letter and validates as a session", () => {
    const items = programItemsToSession(
      [
        it_({ item_order: 3, exercise_id: "EX3", superset: "B", side: "L/P", note: "pomalu" }),
        it_({ item_order: 1 }),
        it_({ item_order: 2, exercise_id: "EX2", superset: "B", rest_s: 2000 }),
      ],
      { EX1: "Dřep", EX2: "Shyb", EX3: "Výpad" },
    );
    expect(items.map((i) => [i.name, i.superset])).toEqual([
      ["Dřep", false],
      ["Shyb", false],
      ["Výpad", true],
    ]);
    expect(items[1].rest_s).toBe(900);
    expect(items[2].note).toBe("strana: L/P · pomalu");
    expect(items.every((i) => i.exercise_id === null)).toBe(true);
    expect(validateSession({ title: "S1", kind: "strength", items }).ok).toBe(true);
  });

  it("falls back to the exercise id when the name is unknown", () => {
    expect(programItemsToSession([it_({ exercise_id: "EX9" })], {})[0].name).toBe("EX9");
  });
});
