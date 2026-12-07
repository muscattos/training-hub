import { NextResponse, type NextRequest } from "next/server";
import { isAuthorizedCron } from "@/lib/cron-auth";
import { nameFromMetadata } from "@/lib/auth";
import { sendEmail } from "@/lib/email/resend";
import { pragueToday } from "@/lib/overview/queries";
import { createAdminClient } from "@/lib/supabase/admin";
import { scopeToUser } from "@/lib/supabase/scoped";
import { appUrlFromEnv, summaryWeek } from "@/lib/weekly/config";
import { renderWeeklyEmail } from "@/lib/weekly/email";
import { loadWeeklySummary } from "@/lib/weekly/queries";

export const maxDuration = 30;

/**
 * Weekly summary e-mail, called on Monday morning by GitHub Actions (.github/workflows/weekly-summary.yml)
 * with `Authorization: Bearer <CRON_SECRET>`. Summarises last Monday–Sunday, or `?week=YYYY-MM-DD`.
 *
 * For now it goes to one person: WEEKLY_SUMMARY_USER_ID (their Auth e-mail). Data is read through a
 * read-only client limited to that user. The Resend idempotency key (user + week) keeps a rerun on the
 * same day from sending it twice.
 */
export async function POST(request: NextRequest) {
  if (!isAuthorizedCron(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const userId = process.env.WEEKLY_SUMMARY_USER_ID;
  const apiKey = process.env.RESEND_API_KEY;
  if (!userId || !apiKey) {
    return NextResponse.json({ status: "skipped", reason: "WEEKLY_SUMMARY_USER_ID or RESEND_API_KEY not set" });
  }

  const week = summaryWeek(request.nextUrl.searchParams.get("week"), pragueToday());
  const admin = createAdminClient();
  const { data: user, error: userError } = await admin.auth.admin.getUserById(userId);
  const to = user?.user?.email;
  if (userError || !to) {
    return NextResponse.json({ status: "error", error: `user not found: ${userError?.message ?? "no e-mail"}` }, { status: 500 });
  }

  const db = scopeToUser(admin, userId, { readOnly: true });
  const summary = await loadWeeklySummary(db, week);
  const { subject, html } = renderWeeklyEmail(summary, { appUrl: appUrlFromEnv(request.nextUrl.origin), name: nameFromMetadata(user.user.user_metadata) });

  const from = process.env.WEEKLY_SUMMARY_FROM || "Training Hub <onboarding@resend.dev>";
  const sent = await sendEmail({ from, to, subject, html, idempotencyKey: `weekly-summary/${userId}/${week}` }, apiKey);
  if (!sent.ok) {
    console.error(`[weekly-summary] Resend HTTP ${sent.status}: ${sent.error}`);
    return NextResponse.json({ status: "error", week, error: sent.error }, { status: 502 });
  }
  return NextResponse.json({ status: "ok", week, id: sent.id });
}
