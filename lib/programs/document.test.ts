import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseProgramWorkbook } from "./parse";
import { documentFromData, structureDocument } from "./document";

const path = (n: string) => join(__dirname, "../../fixtures", n);
const load = (n: string) => documentFromData(parseProgramWorkbook(new Uint8Array(readFileSync(path(n)))).data!);

describe("structureDocument", () => {
  it("nests the template", () => {
    const s = structureDocument(load("program-template.xlsx"));
    expect(s.phases[0].weeks[0].sessions[0].items.map((i) => i.exercise_id)).toEqual(["spanish-squat-iso", "front-squat"]);
    expect(s.alternatives.get("front-squat")?.map((a) => a.rank)).toEqual([1, 2, 3, 4, 5]);
    expect(s.library.map((g) => g.category)).toEqual(["squat", "prehab"]);
  });

  it.runIf(existsSync(path("program-102-v2.1.xlsx")))("keeps every week, session, item and exercise of the real program", () => {
    const s = structureDocument(load("program-102-v2.1.xlsx"));
    const weeks = s.phases.flatMap((p) => p.weeks);
    expect(weeks.length + s.orphanWeeks.length).toBe(22);
    const sessions = weeks.flatMap((w) => w.sessions);
    expect(sessions).toHaveLength(241);
    expect(sessions.flatMap((x) => x.items)).toHaveLength(1369);
    expect(s.library.flatMap((g) => g.exercises)).toHaveLength(184);
  });
});
