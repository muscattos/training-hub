import { describe, expect, it } from "vitest";
import { planAction } from "./plan";

const base = { id: "p1", date: "2026-12-04", source: null, program_id: null, program_session_id: null };

describe("planAction", () => {
  it("opens the workout mode of an own session", () => {
    expect(planAction({ ...base, source: "template" })).toEqual({ href: "/sessions/planned/p1/run", label: "Odcvičit", workout: true });
  });

  it("opens the workout mode of a program session", () => {
    const a = planAction({ ...base, source: "program", program_id: "projekt-102", program_session_id: "W1 D2" });
    expect(a.href).toBe("/programs/projekt-102/session/W1%20D2");
    expect(a.workout).toBe(true);
  });

  it("sends runs from the coach's plan to the calendar day", () => {
    expect(planAction({ ...base, source: "excel" })).toEqual({ href: "/calendar?date=2026-12-04", label: "V kalendáři", workout: false });
  });

  it("falls back to the calendar when a program link is incomplete", () => {
    expect(planAction({ ...base, source: "program", program_id: "x" }).workout).toBe(false);
  });
});
