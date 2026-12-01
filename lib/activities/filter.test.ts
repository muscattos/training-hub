import { describe, expect, it } from "vitest";
import type { ActivityListRow } from "@/lib/activities/queries";
import { activityTotals, filterActivities } from "./filter";

const row = (o: Partial<ActivityListRow>): ActivityListRow => ({
  id: "x",
  sport: "running",
  sub_sport: null,
  activity_type: null,
  load_kg: null,
  name: null,
  start_time: "2026-11-30T06:00:00Z",
  timezone: "+01:00",
  elapsed_s: 3600,
  moving_s: 3600,
  distance_m: 10000,
  ascent_m: null,
  avg_hr: null,
  has_gps: true,
  ...o,
});

const rows = [
  row({ id: "run", name: "Ranní běh", start_time: "2026-11-30T06:00:00Z", elapsed_s: 3000, distance_m: 9000 }),
  row({ id: "karate", sport: "training", activity_type: "karate", name: "Kata", start_time: "2026-11-20T17:00:00Z", elapsed_s: 5400, distance_m: null }),
  row({ id: "old", name: "Dlouhý výběh", start_time: "2026-06-01T06:00:00Z", elapsed_s: 7200, distance_m: 20000 }),
];
const now = Date.parse("2026-12-01T12:00:00Z");
const base = { query: "", categories: [], days: null, sort: "newest" as const };

describe("filterActivities", () => {
  it("sorts newest first by default", () => {
    expect(filterActivities(rows, base, now).map((r) => r.id)).toEqual(["run", "karate", "old"]);
  });
  it("filters by category", () => {
    expect(filterActivities(rows, { ...base, categories: ["karate"] }, now).map((r) => r.id)).toEqual(["karate"]);
  });
  it("filters by period", () => {
    expect(filterActivities(rows, { ...base, days: 30 }, now).map((r) => r.id)).toEqual(["run", "karate"]);
  });
  it("searches name and sport without diacritics", () => {
    expect(filterActivities(rows, { ...base, query: "vybeh" }, now).map((r) => r.id)).toEqual(["old"]);
    expect(filterActivities(rows, { ...base, query: "KARATE" }, now).map((r) => r.id)).toEqual(["karate"]);
  });
  it("sorts by duration and distance", () => {
    expect(filterActivities(rows, { ...base, sort: "longest" }, now).map((r) => r.id)).toEqual(["old", "karate", "run"]);
    expect(filterActivities(rows, { ...base, sort: "farthest" }, now).map((r) => r.id)).toEqual(["old", "run", "karate"]);
  });
  it("sums totals", () => {
    expect(activityTotals(rows)).toEqual({ count: 3, seconds: 15600, meters: 29000 });
  });
});
