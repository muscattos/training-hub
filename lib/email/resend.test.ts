import { describe, expect, it, vi } from "vitest";
import { RESEND_URL, sendEmail } from "./resend";

const msg = { from: "Hub <hub@example.com>", to: "me@example.com", subject: "Ahoj", html: "<p>x</p>", idempotencyKey: "weekly/u/2026-11-30" };

describe("sendEmail", () => {
  it("posts the message with the key, JSON body and idempotency key", async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ id: "abc" }), { status: 200 }));
    const r = await sendEmail(msg, "re_test", f as unknown as typeof fetch);
    expect(r).toEqual({ ok: true, id: "abc" });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(RESEND_URL);
    expect(init.method).toBe("POST");
    const h = init.headers as Record<string, string>;
    expect(h.Authorization).toBe("Bearer re_test");
    expect(h["Idempotency-Key"]).toBe("weekly/u/2026-11-30");
    expect(JSON.parse(init.body as string)).toEqual({ from: msg.from, to: ["me@example.com"], subject: "Ahoj", html: "<p>x</p>" });
  });

  it("returns Resend's error message", async () => {
    const f = async () => new Response(JSON.stringify({ name: "validation_error", message: "Invalid `from` field." }), { status: 422 });
    expect(await sendEmail(msg, "re_test", f as unknown as typeof fetch)).toEqual({ ok: false, status: 422, error: "Invalid `from` field." });
  });

  it("reports a network failure instead of throwing", async () => {
    const f = async () => {
      throw new Error("offline");
    };
    expect(await sendEmail(msg, "re_test", f as unknown as typeof fetch)).toEqual({ ok: false, status: 0, error: "offline" });
  });
});
