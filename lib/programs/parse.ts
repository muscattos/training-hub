import { addDays } from "@/lib/calendar/dates";
import { excelSerialToDay, readXlsxSheets, type Cell, type Sheet } from "@/lib/sheet/xlsx";
import { BLOCKS_WITH_ALTERNATIVES, DAYS, META_KEYS, SCHEMA_VERSION, SHEETS, type ColumnSpec } from "./schema";
import type { Issue, ProgramData, ProgramMeta } from "./types";

export type ParseResult = {
  /** Null when there is at least one error: an invalid program is never saved. */
  data: ProgramData | null;
  errors: Issue[];
  warnings: Issue[];
};

const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const GATE_RE = /^G[0-3]$/;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

type ParsedValue = string | number | null;

function cellText(c: Cell): string | null {
  if (c === null) return null;
  const s = String(c).trim();
  return s === "" ? null : s;
}

/** Parse one cell according to its column spec. Returns the value or an error message. */
export function parseCell(c: Cell, col: ColumnSpec): { value: ParsedValue } | { error: string } {
  const raw = cellText(c);
  if (raw === null) return col.required ? { error: `chybí hodnota ve sloupci ${col.name}` } : { value: null };
  switch (col.type) {
    case "text":
    case "key":
      return { value: raw };
    case "id":
      return ID_RE.test(raw)
        ? { value: raw }
        : { error: `${col.name} „${raw}“ smí obsahovat jen malá písmena, číslice a pomlčky` };
    case "gate":
      return GATE_RE.test(raw) ? { value: raw } : { error: `${col.name} „${raw}“ musí být G0 až G3` };
    case "enum":
      return col.values.includes(raw)
        ? { value: raw }
        : { error: `${col.name} „${raw}“ není povolená hodnota (${col.values.join(", ")})` };
    case "int": {
      const n = typeof c === "number" ? c : Number(raw.replace(",", "."));
      if (!Number.isInteger(n)) return { error: `${col.name} „${raw}“ musí být celé číslo` };
      if ((col.min !== undefined && n < col.min) || (col.max !== undefined && n > col.max))
        return { error: `${col.name} ${n} je mimo rozsah ${col.min ?? "…"}–${col.max ?? "…"}` };
      return { value: n };
    }
    case "num": {
      const n = typeof c === "number" ? c : Number(raw.replace(/\s/g, "").replace(",", "."));
      return Number.isFinite(n) ? { value: n } : { error: `${col.name} „${raw}“ musí být číslo` };
    }
    case "date": {
      if (typeof c === "number") return { value: excelSerialToDay(c) };
      const day = raw.slice(0, 10);
      if (!DAY_RE.test(day) || Number.isNaN(Date.parse(`${day}T00:00:00Z`)))
        return { error: `${col.name} „${raw}“ musí být datum ve formátu RRRR-MM-DD` };
      return { value: day };
    }
  }
}

type Row = Record<string, ParsedValue>;
/** `brokenKeys`: first-column values of rows that failed, so references to them don't cascade into more errors. */
type SheetRows = { rows: Row[]; rowNos: number[]; brokenKeys: Set<string> };

function parseSheet(sheet: Sheet, spec: ColumnSpec[], errors: Issue[], warnings: Issue[]): SheetRows {
  const [header, ...body] = sheet.rows;
  const out: SheetRows = { rows: [], rowNos: [], brokenKeys: new Set() };
  if (!header) {
    errors.push({ sheet: sheet.name, row: null, message: "list je prázdný, chybí řádek se záhlavím" });
    return out;
  }
  const colIdx = new Map<string, number>();
  header.cells.forEach((c, i) => {
    const name = cellText(c);
    if (name) colIdx.set(name, i);
  });
  let missingRequired = false;
  for (const col of spec) {
    if (colIdx.has(col.name)) continue;
    if (col.required) {
      errors.push({ sheet: sheet.name, row: header.rowNo, message: `chybí sloupec ${col.name}` });
      missingRequired = true;
    } else {
      warnings.push({ sheet: sheet.name, row: header.rowNo, message: `chybí nepovinný sloupec ${col.name}` });
    }
  }
  const known = new Set(spec.map((c) => c.name));
  for (const name of colIdx.keys())
    if (!known.has(name))
      warnings.push({ sheet: sheet.name, row: header.rowNo, message: `neznámý sloupec ${name} se ignoruje` });
  if (missingRequired) return out;

  for (const r of body) {
    const row: Row = {};
    let ok = true;
    for (const col of spec) {
      const i = colIdx.get(col.name);
      const res = parseCell(i === undefined ? null : (r.cells[i] ?? null), col);
      if ("error" in res) {
        errors.push({ sheet: sheet.name, row: r.rowNo, message: res.error });
        ok = false;
      } else row[col.name] = res.value;
    }
    if (ok) {
      out.rows.push(row);
      out.rowNos.push(r.rowNo);
    } else {
      const key = cellText(r.cells[colIdx.get(spec[0].name)!] ?? null);
      if (key) out.brokenKeys.add(key);
    }
  }
  return out;
}

function parseMeta(sheet: Sheet, errors: Issue[]): ProgramMeta | null {
  const values = new Map<string, { cell: Cell; rowNo: number }>();
  for (const r of sheet.rows) {
    const key = cellText(r.cells[0] ?? null);
    if (!key || key === "key") continue;
    values.set(key, { cell: r.cells[1] ?? null, rowNo: r.rowNo });
  }
  const before = errors.length;
  const get = (key: keyof typeof META_KEYS, kind: ColumnSpec) => {
    const v = values.get(key);
    const res = parseCell(v?.cell ?? null, kind);
    if ("error" in res) {
      errors.push({ sheet: "Meta", row: v?.rowNo ?? null, message: v ? res.error : `chybí klíč ${key}` });
      return null;
    }
    return res.value;
  };
  const meta = {
    schema_version: get("schema_version", { name: "schema_version", required: true, type: "int" }),
    program_id: get("program_id", { name: "program_id", required: true, type: "id" }),
    title: get("title", { name: "title", required: true, type: "text" }),
    start_date: get("start_date", { name: "start_date", required: true, type: "date" }),
    target_date: get("target_date", { name: "target_date", required: false, type: "date" }),
    version_note: get("version_note", { name: "version_note", required: false, type: "text" }),
  };
  if (errors.length > before) return null;
  if (meta.schema_version !== SCHEMA_VERSION) {
    errors.push({
      sheet: "Meta",
      row: values.get("schema_version")?.rowNo ?? null,
      message: `schema_version ${meta.schema_version} není podporovaná (umíme ${SCHEMA_VERSION})`,
    });
    return null;
  }
  return meta as ProgramMeta;
}

/** Parse and validate the sheets of a program workbook. */
export function parseProgram(sheets: Sheet[]): ParseResult {
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  const byName = new Map(sheets.map((s) => [s.name, s]));

  for (const s of sheets)
    if (!s.name.startsWith("_") && s.name !== "Meta" && !(s.name in SHEETS))
      warnings.push({ sheet: s.name, row: null, message: "neznámý list se ignoruje (pomocné listy začínají „_“)" });

  const metaSheet = byName.get("Meta");
  const meta = metaSheet ? parseMeta(metaSheet, errors) : null;
  if (!metaSheet) errors.push({ sheet: "Meta", row: null, message: "chybí list Meta" });

  const parsed = {} as Record<keyof typeof SHEETS, SheetRows>;
  for (const [name, spec] of Object.entries(SHEETS) as [keyof typeof SHEETS, ColumnSpec[]][]) {
    const sheet = byName.get(name);
    if (!sheet) {
      errors.push({ sheet: name, row: null, message: `chybí list ${name}` });
      parsed[name] = { rows: [], rowNos: [], brokenKeys: new Set() };
    } else parsed[name] = parseSheet(sheet, spec, errors, warnings);
  }

  const data = {
    meta: meta as ProgramMeta,
    phases: parsed.Phases.rows,
    weeks: parsed.Weeks.rows,
    sessions: parsed.Sessions.rows,
    items: parsed.SessionItems.rows,
    exercises: parsed.Exercises.rows,
    alternatives: parsed.Alternatives.rows,
    tests: parsed.Tests.rows,
    gates: parsed.Gates.rows,
    sources: parsed.Sources.rows,
  } as unknown as ProgramData;

  crossValidate(data, parsed, errors, warnings);
  const sortIssues = (a: Issue, b: Issue) => (a.row ?? 0) - (b.row ?? 0);
  return {
    data: errors.length || !meta ? null : data,
    errors: stableGroup(errors, sortIssues),
    warnings: stableGroup(warnings, sortIssues),
  };
}

/** Group issues by sheet (in first-seen order) and sort by row inside each sheet. */
function stableGroup(issues: Issue[], cmp: (a: Issue, b: Issue) => number): Issue[] {
  const order: string[] = [];
  const groups = new Map<string, Issue[]>();
  for (const i of issues) {
    if (!groups.has(i.sheet)) {
      groups.set(i.sheet, []);
      order.push(i.sheet);
    }
    groups.get(i.sheet)!.push(i);
  }
  return order.flatMap((s) => groups.get(s)!.sort(cmp));
}

function crossValidate(
  data: ProgramData,
  parsed: Record<keyof typeof SHEETS, SheetRows>,
  errors: Issue[],
  warnings: Issue[],
) {
  const rowOf = (sheet: keyof typeof SHEETS, i: number) => parsed[sheet].rowNos[i] ?? null;
  const err = (sheet: keyof typeof SHEETS, i: number | null, message: string) =>
    errors.push({ sheet, row: i === null ? null : rowOf(sheet, i), message });

  /** Reference check that stays quiet when the target row exists but is itself invalid. */
  const exists = (sheet: keyof typeof SHEETS, known: Set<string | number>, key: string | number) =>
    known.has(key) || parsed[sheet].brokenKeys.has(String(key));

  const unique = <T>(sheet: keyof typeof SHEETS, rows: T[], key: (r: T) => string | number, label: string) => {
    const seen = new Set<string | number>();
    rows.forEach((r, i) => {
      const k = key(r);
      if (seen.has(k)) err(sheet, i, `${label} „${k}“ je v listu víckrát`);
      seen.add(k);
    });
    return seen;
  };

  const phaseIds = unique("Phases", data.phases, (p) => p.phase_id, "phase_id");
  const weekNos = unique("Weeks", data.weeks, (w) => w.week_no, "week_no");
  const sessionIds = unique("Sessions", data.sessions, (s) => s.session_id, "session_id");
  unique("SessionItems", data.items, (it) => `${it.session_id} / ${it.order}`, "session_id / order");
  const exerciseIds = unique("Exercises", data.exercises, (e) => e.exercise_id, "exercise_id");
  unique("Alternatives", data.alternatives, (a) => `${a.exercise_id} / ${a.rank}`, "exercise_id / rank");
  unique("Tests", data.tests, (t) => t.test_id, "test_id");
  unique("Gates", data.gates, (g) => g.gate_id, "gate_id");
  unique("Sources", data.sources, (s) => s.source_id, "source_id");

  data.phases.forEach((p, i) => {
    if (p.week_from > p.week_to) err("Phases", i, `week_from ${p.week_from} je větší než week_to ${p.week_to}`);
  });

  const weekStart = new Map<number, string>();
  data.weeks.forEach((w, i) => {
    weekStart.set(w.week_no, w.start_date);
    if (!exists("Phases", phaseIds, w.phase_id)) err("Weeks", i, `fáze „${w.phase_id}“ neexistuje v listu Phases`);
    else {
      const p = data.phases.find((x) => x.phase_id === w.phase_id);
      if (p && (w.week_no < p.week_from || w.week_no > p.week_to))
        warnings.push({
          sheet: "Weeks",
          row: rowOf("Weeks", i),
          message: `týden ${w.week_no} leží mimo rozsah fáze ${p.phase_id} (${p.week_from}–${p.week_to})`,
        });
    }
    if (data.meta?.start_date) {
      const expected = addDays(data.meta.start_date, (w.week_no - 1) * 7);
      if (w.start_date !== expected)
        err("Weeks", i, `týden ${w.week_no} má začínat ${expected} (start_date + ${w.week_no - 1} týdnů), ne ${w.start_date}`);
    }
  });

  data.sessions.forEach((s, i) => {
    const start = weekStart.get(s.week_no);
    if (!exists("Weeks", weekNos, s.week_no)) err("Sessions", i, `týden ${s.week_no} neexistuje v listu Weeks`);
    else if (start) {
      const expected = addDays(start, DAYS.indexOf(s.day as (typeof DAYS)[number]));
      if (s.date !== expected) err("Sessions", i, `${s.session_id}: ${s.day} v týdnu ${s.week_no} je ${expected}, ne ${s.date}`);
    }
  });

  const needAlternatives = new Map<string, number>();
  data.items.forEach((it, i) => {
    if (!exists("Sessions", sessionIds, it.session_id)) err("SessionItems", i, `jednotka „${it.session_id}“ neexistuje v listu Sessions`);
    if (!exists("Exercises", exerciseIds, it.exercise_id)) err("SessionItems", i, `cvik „${it.exercise_id}“ neexistuje v listu Exercises`);
    else if (exerciseIds.has(it.exercise_id) && BLOCKS_WITH_ALTERNATIVES.includes(it.block) && !needAlternatives.has(it.exercise_id))
      needAlternatives.set(it.exercise_id, i);
  });

  data.exercises.forEach((e, i) => {
    for (const key of ["regression_id", "progression_id"] as const) {
      const ref = e[key];
      if (ref && !exists("Exercises", exerciseIds, ref)) err("Exercises", i, `${key} „${ref}“ neexistuje v listu Exercises`);
    }
  });

  const altCount = new Map<string, number>();
  data.alternatives.forEach((a, i) => {
    if (!exists("Exercises", exerciseIds, a.exercise_id)) err("Alternatives", i, `cvik „${a.exercise_id}“ neexistuje v listu Exercises`);
    if (!exists("Exercises", exerciseIds, a.alt_exercise_id))
      err("Alternatives", i, `alternativa „${a.alt_exercise_id}“ neexistuje v listu Exercises`);
    if (a.alt_exercise_id === a.exercise_id) err("Alternatives", i, `cvik „${a.exercise_id}“ nemůže být alternativou sám sobě`);
    altCount.set(a.exercise_id, (altCount.get(a.exercise_id) ?? 0) + 1);
  });
  for (const [exerciseId, itemIndex] of needAlternatives) {
    const n = altCount.get(exerciseId) ?? 0;
    if (n !== 5)
      err("SessionItems", itemIndex, `cvik „${exerciseId}“ je v hlavní/doplňkové části, ale má ${n} alternativ místo 5`);
  }
}

/** Read an .xlsx file and validate it as a program workbook. */
export function parseProgramWorkbook(bytes: Uint8Array): ParseResult {
  let sheets: Sheet[];
  try {
    sheets = readXlsxSheets(bytes);
  } catch (e) {
    return { data: null, errors: [{ sheet: "soubor", row: null, message: (e as Error).message }], warnings: [] };
  }
  return parseProgram(sheets);
}
