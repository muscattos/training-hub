import { describe, expect, it, vi } from "vitest";
import { OFFLINE_HTML, SERVICE_WORKER_JS } from "./service-worker";

/** Runs the worker script against a fake `self` and returns its fetch handler. */
function loadWorker() {
  const handlers: Record<string, (e: unknown) => void> = {};
  const self = { addEventListener: (t: string, h: (e: unknown) => void) => (handlers[t] = h), skipWaiting: vi.fn(), clients: { claim: vi.fn() } };
  new Function("self", "fetch", "Response", SERVICE_WORKER_JS)(self, globalThis.fetchMock, Response);
  return handlers;
}

declare global {
  var fetchMock: ReturnType<typeof vi.fn>;
}

describe("service worker", () => {
  it("is valid JavaScript and registers install, activate and fetch", () => {
    globalThis.fetchMock = vi.fn();
    expect(Object.keys(loadWorker()).sort()).toEqual(["activate", "fetch", "install"]);
  });

  it("leaves everything but page navigations alone (no caching of data)", () => {
    globalThis.fetchMock = vi.fn();
    const respondWith = vi.fn();
    loadWorker().fetch({ request: { mode: "cors" }, respondWith });
    expect(respondWith).not.toHaveBeenCalled();
  });

  it("passes navigations through and shows the Czech offline page when the network fails", async () => {
    globalThis.fetchMock = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    let reply: Promise<Response> | undefined;
    loadWorker().fetch({ request: { mode: "navigate" }, respondWith: (p: Promise<Response>) => (reply = p) });
    const res = await reply!;
    expect(res.status).toBe(503);
    expect(await res.text()).toContain("Jsi bez připojení");
  });

  it("returns the real page when online", async () => {
    const page = new Response("ok");
    globalThis.fetchMock = vi.fn().mockResolvedValue(page);
    let reply: Promise<Response> | undefined;
    loadWorker().fetch({ request: { mode: "navigate" }, respondWith: (p: Promise<Response>) => (reply = p) });
    expect(await reply!).toBe(page);
  });

  it("offline page reloads itself when the connection returns", () => {
    expect(OFFLINE_HTML).toContain('addEventListener("online"');
  });
});
