import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("server-only", () => ({}));
vi.mock("./pairing-db", () => ({ pairPlans: vi.fn(async () => 0) }));

const { deletePlan, movePlan, savePlanFromForm } = await import("./mutations");

const ID = "11111111-1111-4111-8111-111111111111";
const COACH = { sources: ["manual", "excel"] as const };

/** Fake client: records calls; every awaited query resolves to `result(table, calls)`. */
function fakeDb(result: (table: string) => { data: unknown; error: unknown }) {
  const calls: unknown[][] = [];
  const chain = (table: string): unknown =>
    new Proxy(
      {},
      {
        get: (_t, prop) =>
          prop === "then"
            ? (resolve: (v: unknown) => void) => resolve(result(table))
            : (...a: unknown[]) => (calls.push([table, prop, ...a]), chain(table)),
      },
    );
  const db = { from: (t: string) => (calls.push([t, "from"]), chain(t)) } as unknown as SupabaseClient;
  return { db, calls };
}

describe("plan mutations", () => {
  it("limits a coach's delete to runs from the plan", async () => {
    const { db, calls } = fakeDb(() => ({ data: [{ id: ID }], error: null }));
    expect(await deletePlan(db, ID, COACH)).toEqual({ ok: true, errors: [] });
    expect(calls).toContainEqual(["planned_workouts", "in", "source", ["manual", "excel"]]);
  });

  it("reports a program session the coach may not delete", async () => {
    const { db } = fakeDb(() => ({ data: [], error: null }));
    const r = await deletePlan(db, ID, COACH);
    expect(r?.ok).toBe(false);
    expect(r?.errors[0]).toMatch(/jednotka z programu/);
  });

  it("does not add the source filter for the owner", async () => {
    const { db, calls } = fakeDb(() => ({ data: [{ id: ID }], error: null }));
    await movePlan(db, ID, "2026-12-10");
    expect(calls.some((c) => c[1] === "in")).toBe(false);
    expect(calls).toContainEqual(["planned_workouts", "update", { date: "2026-12-10" }]);
  });

  it("rejects malformed ids and dates before touching the database", async () => {
    const { db, calls } = fakeDb(() => ({ data: [], error: null }));
    expect((await movePlan(db, "x", "2026-12-10"))?.ok).toBe(false);
    expect((await movePlan(db, ID, "10. 12."))?.ok).toBe(false);
    expect((await deletePlan(db, "'; drop", COACH))?.ok).toBe(false);
    expect(calls).toEqual([]);
  });

  it("inserts a coach's new run as a manual entry", async () => {
    const { db, calls } = fakeDb(() => ({ data: { id: ID }, error: null }));
    const form = new FormData();
    form.set("date", "2026-12-10");
    form.set("sport", "running");
    form.set("title", "Klus 8 km");
    expect(await savePlanFromForm(db, form, COACH)).toEqual({ ok: true, errors: [] });
    const insert = calls.find((c) => c[1] === "insert");
    expect(insert?.[2]).toMatchObject({ date: "2026-12-10", sport: "running", title: "Klus 8 km", source: "manual" });
  });

  it("refuses to update an entry outside the allowed sources", async () => {
    const { db } = fakeDb((t) => (t === "planned_workouts" ? { data: [], error: null } : { data: null, error: null }));
    const form = new FormData();
    form.set("id", ID);
    form.set("date", "2026-12-10");
    form.set("sport", "strength");
    form.set("title", "Full body");
    expect((await savePlanFromForm(db, form, COACH))?.ok).toBe(false);
  });
});
