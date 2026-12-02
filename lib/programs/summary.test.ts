import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseProgramWorkbook } from "./parse";
import { summarizeProgram } from "./summary";

describe("summarizeProgram", () => {
  it("summarises the template", () => {
    const bytes = new Uint8Array(readFileSync(join(__dirname, "../../fixtures/program-template.xlsx")));
    const s = summarizeProgram(parseProgramWorkbook(bytes).data!);
    expect(s.counts).toMatchObject({ weeks: 1, sessions: 1, items: 2, exercises: 7 });
    expect(s.phases).toEqual([{ id: "p1", name: "Base + hypertrofie", weeks: "3–6", sessions: 1 }]);
    expect(s.kinds).toEqual([{ kind: "strength", count: 1 }]);
    expect([s.firstDate, s.lastDate]).toEqual(["2026-12-15", "2026-12-15"]);
  });
});
