import { NextResponse, type NextRequest } from "next/server";
import { isAuthorizedCron } from "@/lib/cron-auth";
import { recomputeMetrics } from "@/lib/analytics/metrics-db";
import { runGarminSync } from "@/lib/garmin/sync";
import { createAdminClient } from "@/lib/supabase/admin";

// Several FIT downloads and imports per run.
export const maxDuration = 60;

/**
 * Scheduled Garmin sync, called hourly by GitHub Actions with `Authorization: Bearer <CRON_SECRET>`.
 * No user session here, so it uses the secret Supabase key; the bearer check is the only gate.
 */
export async function POST(request: NextRequest) {
  if (!isAuthorizedCron(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const apiKey = process.env.GARMIN_API_KEY?.trim();
  if (!apiKey) return NextResponse.json({ error: "GARMIN_API_KEY missing" }, { status: 500 });

  const admin = createAdminClient();
  const result = await runGarminSync(admin, apiKey);
  // Fill in metrics for older activities a few at a time (new imports compute their own).
  await recomputeMetrics(admin, { mode: "missing", limit: 3 }).catch(() => null);
  if (result.status === "error") return NextResponse.json(result, { status: 502 });
  return NextResponse.json(
    result.status === "ok"
      ? { status: "ok", imported: result.imported, duplicates: result.duplicates, failed: result.failed.length, more: result.more, health: result.health }
      : result,
  );
}
