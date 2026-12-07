import { describe, expect, it } from "vitest";
import { applyDraft, DRAFT_MAX_AGE_MS, makeDraft, parseDraft } from "./draft";

const now = 1_800_000_000_000;

describe("workout draft", () => {
  it("round-trips through JSON", () => {
    const d = makeDraft({ "0-1": { loadKg: "60", reps: "8" } }, "šlo to", now);
    expect(parseDraft(JSON.stringify(d), now + 1000)).toEqual(d);
  });

  it("ignores garbage, other versions and old drafts", () => {
    expect(parseDraft("{", now)).toBeNull();
    expect(parseDraft(JSON.stringify({ v: 2, savedAt: now, sets: {} }), now)).toBeNull();
    expect(parseDraft(JSON.stringify(makeDraft({}, "", now)), now + DRAFT_MAX_AGE_MS + 1)).toBeNull();
    expect(parseDraft(null, now)).toBeNull();
  });

  it("fills only sets that are not ticked", () => {
    const sets = {
      "0-1": { done: true, loadKg: "60", reps: "8", rir: "2" },
      "0-2": { done: false, loadKg: "60", reps: "8", rir: "" },
    };
    const draft = makeDraft(
      { "0-1": { loadKg: "999", reps: "1", rir: "0" }, "0-2": { loadKg: "62,5", reps: "6", rir: "1" }, "9-9": { loadKg: "1", reps: "1" } },
      "",
      now,
    );
    expect(applyDraft(sets, draft)).toEqual({
      "0-1": { done: true, loadKg: "60", reps: "8", rir: "2" },
      "0-2": { done: false, loadKg: "62,5", reps: "6", rir: "1" },
    });
  });
});
