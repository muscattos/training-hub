import { describe, expect, it } from "vitest";
import { mapImportRows, parseDay, sportFromText, TEMPLATE_EXAMPLE, TEMPLATE_HEADER } from "./import";

describe("parseDay / sportFromText", () => {
  it("parses ISO, Czech and Excel dates", () => {
    expect(parseDay("2026-12-07")).toBe("2026-12-07");
    expect(parseDay("7.12.2026")).toBe("2026-12-07");
    expect(parseDay("7. 12. 2026")).toBe("2026-12-07");
    expect(parseDay(46363)).toBe("2026-12-07");
    expect(parseDay("31.2.2026")).toBeNull();
  });
  it("maps Czech sport names with or without diacritics", () => {
    expect(sportFromText("Běh")).toBe("running");
    expect(sportFromText("beh")).toBe("running");
    expect(sportFromText("Posilovna")).toBe("strength");
    expect(sportFromText("Šachy")).toBeNull();
  });
});

describe("mapImportRows", () => {
  it("imports the template example row", () => {
    const r = mapImportRows([[...TEMPLATE_HEADER], [...TEMPLATE_EXAMPLE]]);
    expect(r.errors).toEqual([]);
    expect(r.plans[0]).toMatchObject({
      row: 2,
      date: "2026-12-07",
      sport: "running",
      title: "Intervaly",
      planned_duration_s: 3600,
      planned_distance_m: 10000,
      target_zone: "Z4",
    });
    expect(r.plans[0].structure?.steps).toHaveLength(3);
  });
  it("reports bad rows by Excel row number and keeps the good ones", () => {
    const r = mapImportRows([
      ["Datum", "Sport", "Název", "Trvání (min)", "Poznámka"],
      ["8.12.2026", "Karate", "Kata", "1:30", "dojo"],
      ["32.12.2026", "Šachy", "", "x", ""],
      ["9.12.2026", "", "Volno?", "", ""],
    ]);
    expect(r.plans.map((p) => [p.row, p.sport, p.planned_duration_s, p.description])).toEqual([
      [2, "karate", 5400, "dojo"],
      [4, "running", null, null],
    ]);
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0].row).toBe(3);
    expect(r.errors[0].message).toContain("neplatné datum");
    expect(r.errors[0].message).toContain("Šachy");
  });
  it("uses structure totals when duration is empty", () => {
    const r = mapImportRows([
      ["Datum", "Název", "Struktura"],
      ["2026-12-10", "Tempo", "WU 10'; 20' Z3; CD 10'"],
    ]);
    expect(r.plans[0].planned_duration_s).toBe(2400);
  });
  it("rejects a sheet without the required columns", () => {
    expect(mapImportRows([["foo", "bar"]]).errors[0].message).toContain("Datum");
  });
});
