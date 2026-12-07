import { describe, expect, it } from "vitest";
import { effectiveStatus, planAction, workoutStates } from "./plan";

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

  it("opens the training page of a run from the coach's plan", () => {
    expect(planAction({ ...base, source: "excel" })).toEqual({ href: "/calendar/p1", label: "Otevřít", workout: false });
  });

  it("falls back to the training page when a program link is incomplete", () => {
    expect(planAction({ ...base, source: "program", program_id: "x" }).workout).toBe(false);
  });

  it("continues a started session", () => {
    expect(planAction({ ...base, source: "template", workout: "started" })).toEqual({
      href: "/sessions/planned/p1/run",
      label: "Pokračovat",
      workout: true,
    });
  });

  it("shows a finished session on its training page", () => {
    expect(planAction({ ...base, source: "template", workout: "finished" })).toEqual({ href: "/calendar/p1", label: "Zobrazit", workout: false });
  });
});

describe("effectiveStatus", () => {
  it("counts a finished log as done without a watch recording", () => {
    expect(effectiveStatus("planned", "finished")).toBe("done");
    expect(effectiveStatus("skipped", "finished")).toBe("done");
  });

  it("keeps the pairing status otherwise", () => {
    expect(effectiveStatus("partial", "finished")).toBe("partial");
    expect(effectiveStatus("skipped", "started")).toBe("skipped");
    expect(effectiveStatus("planned", "none")).toBe("planned");
  });
});

describe("workoutStates", () => {
  const plans = [
    { id: "own", program_id: null, program_session_id: null },
    { id: "prog", program_id: "p102", program_session_id: "W1D2" },
    { id: "run", program_id: null, program_session_id: null },
  ];
  const log = (o: Partial<{ planned_workout_id: string; program_id: string; session_id: string; finished_at: string }>) => ({
    planned_workout_id: null,
    program_id: null,
    session_id: null,
    finished_at: null,
    ...o,
  });

  it("links logs by plan id and by program session", () => {
    const s = workoutStates(plans, [log({ planned_workout_id: "own" }), log({ program_id: "p102", session_id: "W1D2", finished_at: "x" })]);
    expect(Object.fromEntries(s)).toEqual({ own: "started", prog: "finished", run: "none" });
  });

  it("prefers finished over started", () => {
    const s = workoutStates(plans, [log({ planned_workout_id: "own", finished_at: "x" }), log({ planned_workout_id: "own" })]);
    expect(s.get("own")).toBe("finished");
  });

  it("ignores the same session id in another program", () => {
    const s = workoutStates(plans, [log({ program_id: "other", session_id: "W1D2", finished_at: "x" })]);
    expect(s.get("prog")).toBe("none");
  });
});
