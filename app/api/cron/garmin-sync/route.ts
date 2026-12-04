import { NextResponse, type NextRequest } from "next/server";
import { isAuthorizedCron } from "@/lib/cron-auth";
import { recomputeMetrics } from "@/lib/analytics/metrics-db";
import { listSyncTargets, recordSyncStatus } from "@/lib/garmin/connections-db";
import { runGarminSync } from "@/lib/garmin/sync";
import { createAdminClient } from "@/lib/supabase/admin";
import { scopeToUser } from "@/lib/supabase/scoped";

// Several FIT downloads and imports per run.
export const maxDuration = 60;

/** Stop starting new users after this many ms, so the function finishes inside maxDuration. */
const TIME_BUDGET_MS = 40_000;

/**
 * Scheduled Garmin sync, called hourly by GitHub Actions with `Authorization: Bearer <CRON_SECRET>`.
 * No user session here, so it uses the secret Supabase key; the bearer check is the only gate.
 * Every user with a Garmin key gets their own sync, through a client limited to their rows (scopeToUser).
 * Users who didn't get a turn (time budget) are first in line next hour, because the list starts
 * with the ones synced longest ago.
 */
export async function POST(request: NextRequest) {
  if (!isAuthorizedCron(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const started = Date.now();
  const admin = createAdminClient();
  const targets = await listSyncTargets(admin);
  if (targets.length === 0) return NextResponse.json({ status: "ok", users: 0 });

  // A few imports per user each run when several people are connected; the next hour continues.
  const maxImports = targets.length > 1 ? 5 : 10;
  const results: { user: string; status: string; imported?: number; error?: string }[] = [];

  for (const t of targets) {
    if (Date.now() - started > TIME_BUDGET_MS) {
      results.push({ user: t.userId.slice(0, 8), status: "skipped (time)" });
      continue;
    }
    if (!t.key) {
      await recordSyncStatus(admin, t.userId, false, "Uložený klíč nejde přečíst, vlož ho v Profilu znovu.");
      results.push({ user: t.userId.slice(0, 8), status: "error", error: "unreadable key" });
      continue;
    }
    const db = scopeToUser(admin, t.userId);
    const r = await runGarminSync(db, t.key, { userId: t.userId, maxImports });
    if (r.status === "ok") {
      // Fill in metrics for older activities a few at a time (new imports compute their own).
      await recomputeMetrics(db, { mode: "missing", limit: 2 }).catch(() => null);
      await recordSyncStatus(admin, t.userId, r.failed.length === 0 || r.imported > 0, r.failed[0]);
      results.push({ user: t.userId.slice(0, 8), status: "ok", imported: r.imported });
    } else if (r.status === "error") {
      await recordSyncStatus(admin, t.userId, false, r.message);
      results.push({ user: t.userId.slice(0, 8), status: "error", error: r.message });
    } else {
      results.push({ user: t.userId.slice(0, 8), status: r.status });
    }
  }

  const allFailed = results.every((r) => r.status === "error");
  return NextResponse.json({ status: allFailed ? "error" : "ok", users: targets.length, results }, { status: allFailed ? 502 : 200 });
}
