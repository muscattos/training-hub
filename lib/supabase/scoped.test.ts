import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { scopeToUser, ScopeError } from "./scoped";

/** A fake client that records the calls a query makes. */
function fakeClient() {
  const calls: unknown[][] = [];
  const chain = (): Record<string, (...a: unknown[]) => unknown> =>
    new Proxy({}, { get: (_t, prop) => (...a: unknown[]) => (calls.push([prop, ...a]), chain()) });
  const client = {
    from: (t: string) => (calls.push(["from", t]), chain()),
    storage: { from: (b: string) => ({ download: (p: string) => calls.push(["download", b, p]), upload: () => null }) },
    rpc: () => null,
    auth: {},
  };
  return { client: client as unknown as SupabaseClient, calls };
}

const U = "00000000-0000-0000-0000-00000000000b";

describe("scopeToUser", () => {
  it("adds the user filter to reads, updates and deletes", () => {
    const { client, calls } = fakeClient();
    const db = scopeToUser(client, U);
    db.from("activities").select("id").order("start_time");
    expect(calls).toEqual([["from", "activities"], ["select", "id"], ["eq", "user_id", U], ["order", "start_time"]]);
    calls.length = 0;
    db.from("planned_workouts").update({ status: "done" }).eq("id", "x");
    expect(calls).toEqual([["from", "planned_workouts"], ["update", { status: "done" }, undefined], ["eq", "user_id", U], ["eq", "id", "x"]]);
    calls.length = 0;
    db.from("laps").delete().eq("activity_id", "a");
    expect(calls.slice(1, 3)).toEqual([["delete", undefined], ["eq", "user_id", U]]);
  });

  it("stamps user_id on inserted and upserted rows", () => {
    const { client, calls } = fakeClient();
    const db = scopeToUser(client, U);
    db.from("sync_log").insert({});
    db.from("daily_health").upsert([{ date: "2026-12-01" }, { date: "2026-12-02", user_id: "someone-else" }], { onConflict: "user_id,date" });
    expect(calls[1]).toEqual(["insert", { user_id: U }, undefined]);
    expect(calls[3]).toEqual(["upsert", [{ date: "2026-12-01", user_id: U }, { date: "2026-12-02", user_id: U }], { onConflict: "user_id,date" }]);
  });

  it("reads built-in plus own rows of owner_id tables", () => {
    const { client, calls } = fakeClient();
    scopeToUser(client, U).from("exercises").select("id, name");
    expect(calls[2]).toEqual(["or", `owner_id.is.null,owner_id.eq.${U}`]);
  });

  it("read-only refuses every write, rpc and storage uploads", () => {
    const { client } = fakeClient();
    const db = scopeToUser(client, U, { readOnly: true });
    expect(() => db.from("activities").insert({})).toThrow(ScopeError);
    expect(() => db.from("activities").upsert({})).toThrow(ScopeError);
    expect(() => db.from("activities").update({})).toThrow(ScopeError);
    expect(() => db.from("activities").delete()).toThrow(ScopeError);
    expect(() => db.rpc("claim_invite")).toThrow(ScopeError);
    expect((db.storage.from("streams") as unknown as Record<string, unknown>).upload).toBeUndefined();
  });

  it("never runs rpc unscoped, even when writable", () => {
    const { client } = fakeClient();
    expect(() => scopeToUser(client, U).rpc("x")).toThrow(ScopeError);
  });
});
