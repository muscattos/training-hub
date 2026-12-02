import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { readXlsxSheets, type Sheet } from "@/lib/sheet/xlsx";
import { parseCell, parseProgram, parseProgramWorkbook } from "./parse";

const fixturePath = (name: string) => join(__dirname, "../../fixtures", name);
const fixture = (name: string) => new Uint8Array(readFileSync(fixturePath(name)));
/** The real program holds personal health notes, so it may be kept out of the public repo. */
const REAL = "program-102-v2.1.xlsx";

/** Deep copy of the parsed sheets so a test can break one cell without touching the others. */
function sheetsOf(name: string): Sheet[] {
  return structuredClone(readXlsxSheets(fixture(name)));
}

function setCell(sheets: Sheet[], sheetName: string, rowNo: number, column: string, value: string | number | null) {
  const sheet = sheets.find((s) => s.name === sheetName)!;
  const col = sheet.rows[0].cells.indexOf(column);
  const row = sheet.rows.find((r) => r.rowNo === rowNo)!;
  row.cells[col] = value;
}

describe("program-template.xlsx", () => {
  const res = parseProgramWorkbook(fixture("program-template.xlsx"));

  it("imports without errors", () => {
    expect(res.errors).toEqual([]);
    expect(res.data).not.toBeNull();
  });

  it("reads the sample rows", () => {
    const d = res.data!;
    expect(d.meta).toMatchObject({ schema_version: 1, program_id: "projekt-102-v2", start_date: "2026-11-30" });
    expect(d.sessions).toEqual([
      expect.objectContaining({ session_id: "w03-s1", week_no: 3, day: "Út", date: "2026-12-15", gate_required: "G0" }),
    ]);
    expect(d.items.map((i) => i.exercise_id)).toEqual(["spanish-squat-iso", "front-squat"]);
    expect(d.items[1]).toMatchObject({ block: "main", sets: 3, reps: "6-8", load: "RIR 2", rest_s: 150, tempo: "3-1-X-0" });
    expect(d.alternatives.filter((a) => a.exercise_id === "front-squat")).toHaveLength(5);
  });

  it("ignores sheets starting with an underscore", () => {
    expect(res.warnings.some((w) => w.sheet === "_README")).toBe(false);
  });
});

describe.runIf(existsSync(fixturePath(REAL)))("program-102-v2.1.xlsx (real program)", () => {
  let cached: ReturnType<typeof parseProgramWorkbook> | null = null;
  const result = () => (cached ??= parseProgramWorkbook(fixture(REAL)));

  it("imports without errors", () => {
    expect(result().errors).toEqual([]);
    expect(result().warnings).toEqual([]);
  });

  it("has every sheet in full", () => {
    const d = result().data!;
    expect(d.meta.title).toBe("Projekt 102 – síla, mobilita a odolnost");
    expect(d.phases).toHaveLength(8);
    expect(d.weeks).toHaveLength(22);
    expect(d.sessions).toHaveLength(241);
    expect(d.items).toHaveLength(1369);
    expect(d.exercises).toHaveLength(184);
    expect(d.alternatives).toHaveLength(920);
    expect(d.tests).toHaveLength(29);
    expect(d.gates).toHaveLength(4);
    expect(d.sources).toHaveLength(85);
  });

  it("keeps optional cells empty and texts intact", () => {
    const d = result().data!;
    const first = d.items.find((i) => i.session_id === "w02-c0" && i.order === 2)!;
    expect(first).toMatchObject({ exercise_id: "shoulder-cars", rest_s: null, side: "each", reps: "3/strana", load: null });
    const fs = d.exercises.find((e) => e.exercise_id === "front-squat")!;
    expect(fs.execution?.split("|")).toHaveLength(5);
    expect(fs.regression_id).toBe("goblet-squat");
  });
});

describe("broken workbook", () => {
  it("reports sheet and row of each problem", () => {
    const sheets = sheetsOf("program-template.xlsx");
    setCell(sheets, "SessionItems", 3, "exercise_id", "zercher-squat"); // unknown exercise
    setCell(sheets, "Weeks", 2, "type", "peak"); // not an allowed type (must not cascade into Sessions)
    const res = parseProgram(sheets);
    expect(res.data).toBeNull();
    expect(res.errors).toEqual([
      { sheet: "Weeks", row: 2, message: expect.stringContaining("type „peak“") },
            { sheet: "SessionItems", row: 3, message: "cvik „zercher-squat“ neexistuje v listu Exercises" },
    ]);
  });

  it("checks session dates against the week start", () => {
    const sheets = sheetsOf("program-template.xlsx");
    setCell(sheets, "Sessions", 2, "date", "2026-12-16");
    expect(parseProgram(sheets).errors).toEqual([
      { sheet: "Sessions", row: 2, message: "w03-s1: Út v týdnu 3 je 2026-12-15, ne 2026-12-16" },
    ]);
  });

  it("needs exactly 5 alternatives for main exercises", () => {
    const sheets = sheetsOf("program-template.xlsx");
    const alts = sheets.find((s) => s.name === "Alternatives")!;
    alts.rows.pop();
    const res = parseProgram(sheets);
    expect(res.errors).toEqual([
      { sheet: "SessionItems", row: 3, message: "cvik „front-squat“ je v hlavní/doplňkové části, ale má 4 alternativ místo 5" },
    ]);
  });

  it("reports a missing sheet and a missing column", () => {
    const sheets = sheetsOf("program-template.xlsx").filter((s) => s.name !== "Gates");
    sheets.find((s) => s.name === "Exercises")!.rows[0].cells[3] = "kategorie";
    const res = parseProgram(sheets);
    expect(res.errors).toContainEqual({ sheet: "Gates", row: null, message: "chybí list Gates" });
    expect(res.errors).toContainEqual({ sheet: "Exercises", row: 1, message: "chybí sloupec category" });
  });

  it("rejects an unsupported schema version and bad ids", () => {
    const sheets = sheetsOf("program-template.xlsx");
    setCell(sheets, "Meta", 2, "value", 2);
    setCell(sheets, "Phases", 2, "phase_id", "Fáze 1");
    const res = parseProgram(sheets);
    expect(res.errors.map((e) => `${e.sheet}:${e.row}`)).toEqual(["Meta:2", "Phases:2", "Weeks:2"]);
  });

  it("returns a readable error for a file that is not xlsx", () => {
    const res = parseProgramWorkbook(new TextEncoder().encode("hello"));
    expect(res.data).toBeNull();
    expect(res.errors).toHaveLength(1);
  });
});

describe("parseCell", () => {
  it("parses numbers, dates and ids", () => {
    expect(parseCell(46385, { name: "d", required: true, type: "date" })).toEqual({ value: "2026-12-29" });
    expect(parseCell("2026-12-15 00:00:00", { name: "d", required: true, type: "date" })).toEqual({ value: "2026-12-15" });
    expect(parseCell("12,5", { name: "n", required: false, type: "num" })).toEqual({ value: 12.5 });
    expect(parseCell(5, { name: "reps", required: true, type: "text" })).toEqual({ value: "5" });
    expect(parseCell("2.5", { name: "sets", required: true, type: "int" })).toHaveProperty("error");
    expect(parseCell(" ", { name: "x", required: true, type: "text" })).toHaveProperty("error");
    expect(parseCell(null, { name: "x", required: false, type: "id" })).toEqual({ value: null });
  });
});
