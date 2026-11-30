/**
 * Garmin Connect "Export Original" names files `<activityId>_ACTIVITY.fit`.
 * The FIT itself does not contain that id, so we read it from the name when present.
 */
export function garminIdFromFilename(name: string): number | null {
  const m = /^(\d{5,20})_ACTIVITY\.fit$/i.exec(name.trim());
  if (!m) return null;
  const id = Number(m[1]);
  return Number.isSafeInteger(id) ? id : null;
}
