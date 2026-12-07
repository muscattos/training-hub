import { describe, expect, it, vi } from "vitest";
import { MAX_ONLINE_ATTEMPTS, createSaveQueue, retryDelay, type QueueState } from "./save-queue";

function deps(online = true) {
  let goOnline: () => void = () => {};
  const d = {
    online,
    sleep: vi.fn(async () => {}),
    onlineAgain: () => new Promise<void>((r) => (goOnline = r)),
    isOnline: () => d.online,
  };
  return { d, goOnline: () => goOnline() };
}

describe("retryDelay", () => {
  it("doubles up to 30 s", () => {
    expect([0, 1, 2, 3, 10].map(retryDelay)).toEqual([1000, 2000, 4000, 8000, 30_000]);
  });
});

describe("createSaveQueue", () => {
  it("runs jobs one after another, in order", async () => {
    const { d } = deps();
    const q = createSaveQueue(d, () => {});
    const order: string[] = [];
    let release!: () => void;
    const first = q.enqueue(async () => {
      order.push("1 start");
      await new Promise<void>((r) => (release = r));
      order.push("1 end");
    });
    const second = q.enqueue(async () => {
      order.push("2");
    });
    await Promise.resolve();
    await Promise.resolve();
    expect(order).toEqual(["1 start"]);
    release();
    expect(await first).toBe(true);
    expect(await second).toBe(true);
    expect(order).toEqual(["1 start", "1 end", "2"]);
  });

  it("retries a job that throws while offline until it gets through, then reports done", async () => {
    const { d } = deps(false);
    const states: QueueState[] = [];
    const q = createSaveQueue(d, (s) => states.push(s));
    let calls = 0;
    const ok = await q.enqueue(async () => {
      calls++;
      if (calls < 8) throw new Error("Failed to fetch");
    });
    expect(ok).toBe(true);
    expect(calls).toBe(8); // offline: never gives up
    expect(states.some((s) => s.waiting)).toBe(true);
    expect(q.state()).toEqual({ pending: 0, waiting: false, lastError: null });
  });

  it("gives up after a few failures while online and tells the caller", async () => {
    const { d } = deps(true);
    const q = createSaveQueue(d, () => {});
    const onGiveUp = vi.fn();
    const ok = await q.enqueue(async () => {
      throw new Error("boom");
    }, onGiveUp);
    expect(ok).toBe(false);
    expect(onGiveUp).toHaveBeenCalledWith("boom");
    expect(d.sleep).toHaveBeenCalledTimes(MAX_ONLINE_ATTEMPTS - 1);
  });

  it("keeps later jobs waiting behind a failing one, and runs them after", async () => {
    const { d, goOnline } = deps(false);
    d.sleep = vi.fn(() => new Promise<void>(() => {})); // only coming back online wakes it
    const q = createSaveQueue(d, () => {});
    let fail = true;
    const ran: string[] = [];
    const a = q.enqueue(async () => {
      if (fail) throw new Error("offline");
      ran.push("a");
    });
    const b = q.enqueue(async () => {
      ran.push("b");
    });
    await new Promise((r) => setTimeout(r, 0));
    expect(ran).toEqual([]);
    expect(q.state()).toMatchObject({ pending: 2, waiting: true });
    fail = false;
    d.online = true;
    goOnline();
    await a;
    await b;
    expect(ran).toEqual(["a", "b"]);
  });
});
