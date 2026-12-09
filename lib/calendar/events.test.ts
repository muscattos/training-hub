import { describe, expect, it } from "vitest";
import { buildCalendarEvents, type CalendarActivity, type CalendarPlan } from "./events";

const act: CalendarActivity = {
  id: "a1",
  sport: "running",
  sub_sport: null,
  activity_type: null,
  name: null,
  start_time: "2026-11-30T23:30:00Z",
  timezone: "+01:00",
  elapsed_s: 3600,
  distance_m: 10200,
  planned_workout_id: null,
};
const plan: CalendarPlan = {
  id: "p1",
  date: "2026-12-01",
  sport: "karate",
  title: "Kata",
  description: null,
  planned_duration_s: 5400,
  planned_distance_m: null,
  target_zone: null,
  structure: null,
  status: "done",
};

describe("buildCalendarEvents", () => {
  it("places activities on their local day and labels them", () => {
    const [, a] = buildCalendarEvents([act], [plan]);
    expect(a.start).toBe("2026-12-01");
    expect(a.title).toBe("Běh · 10,20 km");
    expect(a.editable).toBe(false);
    expect(a.extendedProps).toEqual({ kind: "activity", activityId: "a1", plannedId: null });
  });
  it("shows plans as outlined, draggable events with a status class (icon drawn in CSS)", () => {
    const [p] = buildCalendarEvents([], [plan]);
    expect(p.title).toBe("Kata");
    expect(p.editable).toBe(true);
    expect(p.backgroundColor).toContain("color-mix");
    expect(p.classNames).toContain("th-plan-done");
  });
  it("uses the manual activity type for label and colour", () => {
    const [r] = buildCalendarEvents([{ ...act, activity_type: "rucking", distance_m: null }], []);
    expect(r.title).toBe("Rucking · 1:00:00");
  });
  it("adds a comment badge only when the activity has comments", () => {
    const [c] = buildCalendarEvents([{ ...act, comment_count: 2 }], []);
    expect(c.title).toBe("Běh · 10,20 km · 💬 2");
    const [n] = buildCalendarEvents([{ ...act, comment_count: 0 }], []);
    expect(n.title).toBe("Běh · 10,20 km");
  });
});

describe("check-in dots", () => {
  it("adds a background event with the score and level class", () => {
    const events = buildCalendarEvents([], [], [{ date: "2026-12-01", score: 72, level: "green", tooltip: "Připravenost 72" }]);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      id: "c:2026-12-01",
      title: "72",
      start: "2026-12-01",
      display: "background",
      editable: false,
      classNames: ["th-checkin", "th-checkin-green"],
      extendedProps: { kind: "checkin", score: 72, level: "green" },
    });
  });
});

describe("shiftEvent", () => {
  const shift = {
    id: "u|1",
    title: "Ranní",
    date: "2026-12-10",
    endDate: "2026-12-10",
    startTime: "06:00",
    endTime: "14:00",
    allDay: false,
    location: null,
  };

  it("puts the work shift first in the day, read-only", () => {
    const events = buildCalendarEvents([], [], [], [shift]);
    expect(events[0]).toMatchObject({ title: "06:00–14:00 · Ranní", start: "2026-12-10", order: 0, editable: false, classNames: ["th-shift"] });
    expect(events[0].end).toBeUndefined();
  });

  it("spans a holiday over several days with an exclusive end", () => {
    const [e] = buildCalendarEvents([], [], [], [{ ...shift, title: "Dovolená", allDay: true, startTime: null, endTime: null, endDate: "2026-12-12" }]);
    expect(e).toMatchObject({ start: "2026-12-10", end: "2026-12-13", title: "více dní · Dovolená" });
  });
});
