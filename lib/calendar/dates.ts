/** Local calendar day (YYYY-MM-DD) of an activity, using its stored UTC offset ("+01:00"), else Prague time. */
export function localDay(startIso: string, utcOffset: string | null): string {
  const date = new Date(startIso);
  const m = utcOffset?.match(/^([+-])(\d{2}):(\d{2})$/);
  if (m) {
    const minutes = (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]));
    return new Date(date.getTime() + minutes * 60_000).toISOString().slice(0, 10);
  }
  return date.toLocaleDateString("sv-SE", { timeZone: "Europe/Prague" });
}

export function isIsoDay(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

/** Add days to a YYYY-MM-DD string. */
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
