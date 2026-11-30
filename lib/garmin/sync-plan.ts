/** Pure helpers for planning a Garmin sync (unit-tested). */

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * First local date to ask Garmin for: a few days before the newest activity we
 * have (late uploads, time zones), or `initialDays` back when the database is empty.
 */
export function syncStartDate(latestStart: string | null, now: Date, opts = { overlapDays: 3, initialDays: 30 }): string {
  const from = latestStart
    ? new Date(new Date(latestStart).getTime() - opts.overlapDays * DAY_MS)
    : new Date(now.getTime() - opts.initialDays * DAY_MS);
  return from.toISOString().slice(0, 10);
}

/** Garmin activity ids we do not have yet, in the order Garmin returned them. */
export function newActivityIds(listed: number[], known: Iterable<number>): number[] {
  const have = new Set(known);
  const seen = new Set<number>();
  return listed.filter((id) => {
    if (have.has(id) || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/** A sync that started less than `staleMinutes` ago and never finished is still running. */
export function isSyncRunning(lastRun: { status: string; started_at: string } | null, now: Date, staleMinutes = 10): boolean {
  if (!lastRun || lastRun.status !== "running") return false;
  return now.getTime() - new Date(lastRun.started_at).getTime() < staleMinutes * 60 * 1000;
}

/** Validate the "download history from" date. Returns an error message in Czech, or null when valid. */
export function backfillDateError(value: string, now: Date): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "Zadej datum ve tvaru RRRR-MM-DD.";
  const d = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) return "Neplatné datum.";
  if (value < "2010-01-01") return "Datum musí být od roku 2010.";
  if (d.getTime() > now.getTime()) return "Datum nesmí být v budoucnosti.";
  return null;
}
