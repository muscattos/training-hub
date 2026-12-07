import { describe, expect, it } from "vitest";
import { coachCanEditPlan, linkCanEditPlan } from "./plan-edit";

describe("coachCanEditPlan", () => {
  it("allows runs from the plan", () => {
    expect(coachCanEditPlan({ source: "manual" })).toBe(true);
    expect(coachCanEditPlan({ source: "excel" })).toBe(true);
    expect(coachCanEditPlan({})).toBe(true);
  });

  it("keeps program and own sessions with the athlete", () => {
    expect(coachCanEditPlan({ source: "program" })).toBe(false);
    expect(coachCanEditPlan({ source: "template" })).toBe(false);
  });
});

describe("linkCanEditPlan", () => {
  it("is on only when the column is true", () => {
    expect(linkCanEditPlan({ can_edit_plan: true })).toBe(true);
    expect(linkCanEditPlan({ can_edit_plan: false })).toBe(false);
    expect(linkCanEditPlan({ can_edit_plan: "true" })).toBe(false);
  });

  it("is off before the migration (no column)", () => {
    expect(linkCanEditPlan({ token: "x" })).toBe(false);
  });
});
