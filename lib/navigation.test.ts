import { describe, expect, it } from "vitest";
import { OWNER_SECTIONS, activeSection, activeTab, sharedSections } from "./navigation";

const owner = (path: string) => activeSection(OWNER_SECTIONS, path)?.id;

describe("activeSection", () => {
  it("puts every owner page under one of the five sections", () => {
    expect(owner("/")).toBe("today");
    expect(owner("/checkin")).toBe("today");
    expect(owner("/calendar")).toBe("plan");
    expect(owner("/calendar/00000000-0000-0000-0000-000000000001")).toBe("plan");
    expect(owner("/sessions/program/projekt-102/W1-S1")).toBe("training");
    expect(owner("/programs/abc/session/s1")).toBe("training");
    expect(owner("/sessions/planned/x/run")).toBe("training");
    expect(owner("/exercises/program")).toBe("training");
    expect(owner("/performance")).toBe("performance");
    expect(owner("/performance/health")).toBe("performance");
    expect(owner("/activities")).toBe("performance");
    expect(owner("/activity/123")).toBe("performance");
    expect(owner("/settings")).toBe("profile");
  });

  it("does not treat a prefix of a word as a match", () => {
    expect(owner("/sessionsx")).toBeUndefined();
  });

  it("keeps the share root exact so its sub-pages pick their own section", () => {
    const shared = sharedSections("/s/tok");
    expect(activeSection(shared, "/s/tok")?.id).toBe("performance");
    expect(activeSection(shared, "/s/tok/activity/1")?.id).toBe("performance");
    expect(activeSection(shared, "/s/tok/calendar")?.id).toBe("plan");
    expect(activeSection(shared, "/s/tok/strength")?.id).toBe("performance");
    expect(activeSection(shared, "/s/tok/program/progress")?.id).toBe("program");
  });
});

describe("activeTab", () => {
  it("shows tabs only on the tab pages themselves", () => {
    const training = OWNER_SECTIONS.find((s) => s.id === "training");
    expect(activeTab(training, "/sessions")?.label).toBe("Jednotky");
    expect(activeTab(training, "/sessions/new")).toBeUndefined();
  });
});
