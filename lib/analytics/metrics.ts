import type { StreamsFile } from "@/lib/activities/streams-file";
import { settingsForDate, type AthleteSettingsRow } from "@/lib/settings/athlete";
import { aerobicDecoupling, banisterTrimp, cardiacDrift, efficiencyFactor, halves, hrTss } from "./load";
import { timeInZones } from "./zones";

/** Per-activity metrics stored in `activity_metrics` (summaries for the overview, CTL/ATL). */
export type ActivityMetrics = {
  time_in_zones: number[] | null;
  trimp: number | null;
  hr_tss: number | null;
  decoupling_pct: number | null;
  efficiency_factor: number | null;
  cardiac_drift_pct: number | null;
  settings_id: string | null;
  /** Where the zones came from: athlete settings valid that day, the watch's own zones, or none. */
  zone_source: "settings" | "watch" | null;
};

export type MetricsInput = {
  localDay: string;
  avg_speed: number | null;
  avg_hr: number | null;
  file: Pick<StreamsFile, "streams" | "garminTimeInZone"> | null;
};

/**
 * Same rules as the activity page: zones and physiology from the settings version valid on the
 * day, else from what the watch stored in the FIT file.
 */
export function computeActivityMetrics(input: MetricsInput, versions: AthleteSettingsRow[]): ActivityMetrics {
  const settings = settingsForDate(versions, input.localDay);
  const gz = input.file?.garminTimeInZone ?? null;
  const zoneBounds = settings?.zones.length ? settings.zones.map((z) => z.min) : gz?.zoneHighBoundaries.slice(0, 5) ?? null;
  const zone_source = settings?.zones.length ? "settings" : zoneBounds ? "watch" : null;
  const hrRest = settings?.hr_rest ?? gz?.restingHr ?? null;
  const hrMax = settings?.hr_max ?? gz?.maxHr ?? null;
  const lthr = settings?.lthr ?? gz?.thresholdHr ?? null;

  const s = input.file?.streams;
  const hr = s?.hr;
  const trimp = s && hr && hrRest && hrMax ? banisterTrimp(s.t, hr, hrRest, hrMax) : null;
  const hr_tss = trimp != null && lthr && hrRest && hrMax ? hrTss(trimp, lthr, hrRest, hrMax) : null;
  const split = s && hr ? halves(s.t, hr, s.speed) : null;
  const efficiency_factor = input.avg_speed && input.avg_hr && s?.speed ? efficiencyFactor(input.avg_speed, input.avg_hr) : null;

  return {
    time_in_zones: zoneBounds && s && hr ? timeInZones(s.t, hr, zoneBounds) : null,
    trimp,
    hr_tss,
    decoupling_pct: split ? aerobicDecoupling(split) : null,
    efficiency_factor,
    cardiac_drift_pct: split ? cardiacDrift(split) : null,
    settings_id: settings?.id ?? null,
    zone_source,
  };
}
