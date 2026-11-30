import { describe, expect, it } from "vitest";
import { parseKm, parseMinutes, parsePlanForm } from "./form";

const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

describe("parseMinutes / parseKm", () => {
  it("parses minutes and h:mm", () => {
    expect(parseMinutes("45")).toBe(2700);
    expect(parseMinutes("1:30")).toBe(5400);
    expect(parseMinutes("12,5")).toBe(750);
    expect(parseMinutes("")).toBeNull();
    expect(parseMinutes("abc")).toBe("invalid");
  });
  it("parses km", () => {
    expect(parseKm("10,5")).toBe(10500);
    expect(parseKm("-1")).toBe("invalid");
  });
});

describe("parsePlanForm", () => {
  it("builds a row", () => {
    const r = parsePlanForm(
      fd({ date: "2026-12-07", sport: "running", title: " Intervaly ", duration: "60", distance: "10", target_zone: "Z4" }),
    );
    expect(r.errors).toEqual([]);
    expect(r.value).toMatchObject({
      date: "2026-12-07",
      sport: "running",
      title: "Intervaly",
      planned_duration_s: 3600,
      planned_distance_m: 10000,
      target_zone: "Z4",
      description: null,
      structure: null,
    });
    expect(r.value).not.toHaveProperty("id");
  });
  it("reports all problems", () => {
    const r = parsePlanForm(fd({ date: "2026-13-01", sport: "chess", title: "", duration: "x", id: "nope" }));
    expect(r.value).toBeUndefined();
    expect(r.errors).toHaveLength(5);
  });
});
