/**
 * Sending e-mail through Resend's REST API with plain fetch (no SDK dependency).
 * Verified in the official docs 2026-12-07 (resend.com/docs/api-reference/emails/send-email):
 *   POST https://api.resend.com/emails, `Authorization: Bearer <key>`, JSON { from, to, subject, html },
 *   success → { id }. `Idempotency-Key` (max 256 chars, kept 24 h) prevents a duplicate send.
 * Free plan: 3 000 e-mails a month, 100 a day.
 */

export const RESEND_URL = "https://api.resend.com/emails";

export type EmailMessage = { from: string; to: string; subject: string; html: string; idempotencyKey?: string };

export type SendResult = { ok: true; id: string } | { ok: false; status: number; error: string };

export async function sendEmail(msg: EmailMessage, apiKey: string, f: typeof fetch = fetch): Promise<SendResult> {
  const headers: Record<string, string> = { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" };
  if (msg.idempotencyKey) headers["Idempotency-Key"] = msg.idempotencyKey.slice(0, 256);
  let res: Response;
  try {
    res = await f(RESEND_URL, {
      method: "POST",
      headers,
      body: JSON.stringify({ from: msg.from, to: [msg.to], subject: msg.subject, html: msg.html }),
      cache: "no-store",
    });
  } catch (e) {
    return { ok: false, status: 0, error: e instanceof Error ? e.message : String(e) };
  }
  const body = (await res.json().catch(() => null)) as { id?: string; message?: string; name?: string } | null;
  if (res.ok && body?.id) return { ok: true, id: body.id };
  return { ok: false, status: res.status, error: body?.message ?? body?.name ?? `HTTP ${res.status}` };
}
