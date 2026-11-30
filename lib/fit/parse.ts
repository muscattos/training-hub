import { Decoder, Stream } from "@garmin/fitsdk";
import { movingTimeSeconds } from "@/lib/analytics/moving-time";
import type {
  GarminTimeInZone,
  ParsedActivity,
  ParsedLap,
  ParsedSet,
  StreamKey,
  Streams,
} from "./types";

// FIT stores coordinates as "semicircles": 2^31 units = 180 degrees.
const SEMICIRCLE_TO_DEG = 180 / 2 ** 31;
// FIT local_timestamp counts seconds from 1989-12-31T00:00:00 in local time.
const FIT_EPOCH_UNIX_S = 631065600;
// Foot sports report cadence per leg (strides/min); we show steps/min.
const FOOT_SPORTS = new Set(["running", "walking", "hiking", "training", "generic"]);

type Rec = Record<string, unknown>;

export class FitParseError extends Error {}

const num = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

const round = (v: number | null, digits = 0): number | null => {
  if (v === null) return null;
  const f = 10 ** digits;
  return Math.round(v * f) / f;
};

const toDate = (v: unknown): Date | null => (v instanceof Date ? v : null);

/** Decode a FIT file (ArrayBuffer / Uint8Array) into a normalised activity. */
export function parseFit(data: ArrayBuffer | Uint8Array): ParsedActivity {
  const buffer =
    data instanceof Uint8Array
      ? (data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer)
      : data;
  const stream = Stream.fromArrayBuffer(buffer);
  if (!Decoder.isFIT(stream)) throw new FitParseError("Soubor není platný FIT.");

  const decoder = new Decoder(stream);
  const { messages, errors } = decoder.read({
    convertDateTimesToDates: true,
    mergeHeartRates: true,
    expandComponents: true,
  });
  if (errors.length > 0 && !messages.sessionMesgs?.length) {
    throw new FitParseError(`FIT se nepodařilo přečíst: ${String(errors[0])}`);
  }

  const session = (messages.sessionMesgs?.[0] ?? {}) as Rec;
  const records = (messages.recordMesgs ?? []) as Rec[];
  const startTime =
    toDate(session.startTime) ?? toDate(records[0]?.timestamp) ?? toDate(messages.fileIdMesgs?.[0]?.timeCreated);
  if (!startTime) throw new FitParseError("FIT neobsahuje čas začátku aktivity.");

  const sport = String(session.sport ?? messages.sportMesgs?.[0]?.sport ?? "generic");
  const subSport = session.subSport ? String(session.subSport) : null;

  const streams = buildStreams(records, startTime, FOOT_SPORTS.has(sport));
  const hasGps = Boolean(streams.lat?.some((v) => v !== null));
  const hasRunningDynamics = Boolean(streams.gct?.some((v) => v !== null));
  const hasPower = Boolean(streams.power?.some((v) => v !== null));

  const timerS = num(session.totalTimerTime);
  const movingFromStreams = streams.speed ? movingTimeSeconds(streams.t, streams.speed) : null;

  const footCadence = (c: unknown, frac: unknown) => {
    const v = num(c);
    if (v === null) return null;
    return FOOT_SPORTS.has(sport) ? Math.round((v + (num(frac) ?? 0)) * 2) : Math.round(v);
  };

  return {
    sport,
    subSport,
    profileName: typeof session.sportProfileName === "string" ? session.sportProfileName : null,
    startTime,
    timezone: utcOffset(messages.activityMesgs?.[0] as Rec | undefined),
    elapsedS: round(num(session.totalElapsedTime)),
    timerS: round(timerS),
    movingS: round(num(session.totalMovingTime) ?? movingFromStreams ?? timerS),
    distanceM: positiveOrNull(num(session.totalDistance)),
    ascentM: num(session.totalAscent),
    descentM: num(session.totalDescent),
    avgHr: num(session.avgHeartRate),
    maxHr: num(session.maxHeartRate),
    avgSpeed: num(session.enhancedAvgSpeed) ?? num(session.avgSpeed),
    maxSpeed: num(session.enhancedMaxSpeed) ?? num(session.maxSpeed),
    avgCadence: footCadence(session.avgRunningCadence ?? session.avgCadence, session.avgFractionalCadence),
    calories: num(session.totalCalories),
    teAerobic: num(session.totalTrainingEffect),
    teAnaerobic: num(session.totalAnaerobicTrainingEffect),
    hasGps,
    hasRunningDynamics,
    hasPower,
    isManual: records.length === 0,
    devices: deviceNames(messages.deviceInfoMesgs as Rec[] | undefined),
    laps: buildLaps((messages.lapMesgs ?? []) as Rec[], startTime, footCadence),
    sets: buildSets((messages.setMesgs ?? []) as Rec[]),
    streams,
    garminTimeInZone: sessionTimeInZone((messages.timeInZoneMesgs ?? []) as Rec[]),
  };
}

function positiveOrNull(v: number | null) {
  return v !== null && v > 0 ? v : null;
}

/** Field name in the FIT record -> our stream key, with unit conversion. */
const RECORD_FIELDS: [StreamKey, string[], (v: number) => number][] = [
  ["dist", ["distance"], (v) => round(v, 1)!],
  ["hr", ["heartRate"], (v) => v],
  ["speed", ["enhancedSpeed", "speed"], (v) => round(v, 3)!],
  ["alt", ["enhancedAltitude", "altitude"], (v) => round(v, 1)!],
  ["lat", ["positionLat"], (v) => round(v * SEMICIRCLE_TO_DEG, 6)!],
  ["lon", ["positionLong"], (v) => round(v * SEMICIRCLE_TO_DEG, 6)!],
  ["temp", ["temperature"], (v) => v],
  ["resp", ["enhancedRespirationRate", "respirationRate"], (v) => round(v, 1)!],
  ["gct", ["stanceTime"], (v) => round(v, 1)!],
  ["gctBal", ["stanceTimeBalance"], (v) => round(v, 2)!],
  ["vo", ["verticalOscillation"], (v) => round(v, 1)!],
  ["vr", ["verticalRatio"], (v) => round(v, 2)!],
  ["stepLen", ["stepLength"], (v) => Math.round(v)],
  ["power", ["power"], (v) => v],
];

function buildStreams(records: Rec[], start: Date, footSport: boolean): Streams {
  const startMs = start.getTime();
  const t: number[] = [];
  const cols: Partial<Record<StreamKey, (number | null)[]>> = {};
  const cad: (number | null)[] = [];

  for (const r of records) {
    const ts = toDate(r.timestamp);
    if (!ts) continue;
    t.push(Math.round((ts.getTime() - startMs) / 1000));

    for (const [key, names, convert] of RECORD_FIELDS) {
      let raw: number | null = null;
      for (const n of names) {
        raw = num(r[n]);
        if (raw !== null) break;
      }
      (cols[key] ??= []).push(raw === null ? null : convert(raw));
    }

    const c = num(r.cadence);
    cad.push(c === null ? null : footSport ? Math.round((c + (num(r.fractionalCadence) ?? 0)) * 2) : c);
  }

  const streams: Streams = { t };
  for (const [key] of RECORD_FIELDS) {
    const col = cols[key];
    if (col?.some((v) => v !== null)) streams[key] = col;
  }
  if (cad.some((v) => v !== null)) streams.cad = cad;
  return streams;
}

function buildLaps(
  laps: Rec[],
  start: Date,
  footCadence: (c: unknown, frac: unknown) => number | null,
): ParsedLap[] {
  return laps.map((l, idx) => {
    const lapStart = toDate(l.startTime);
    return {
      idx,
      startOffsetS: lapStart ? Math.round((lapStart.getTime() - start.getTime()) / 1000) : 0,
      elapsedS: round(num(l.totalElapsedTime)),
      distanceM: positiveOrNull(num(l.totalDistance)),
      avgHr: num(l.avgHeartRate),
      maxHr: num(l.maxHeartRate),
      avgSpeed: num(l.enhancedAvgSpeed) ?? num(l.avgSpeed),
      avgCadence: footCadence(l.avgRunningCadence ?? l.avgCadence, l.avgFractionalCadence),
      ascentM: num(l.totalAscent),
      avgGctMs: num(l.avgStanceTime),
      trigger: typeof l.lapTrigger === "string" ? l.lapTrigger : null,
    };
  });
}

function buildSets(sets: Rec[]): ParsedSet[] {
  return sets.map((s) => {
    const cats = Array.isArray(s.category) ? (s.category as unknown[]) : [s.category];
    const category = cats.map(String).find((c) => c && c !== "unknown" && c !== "undefined") ?? null;
    return {
      startTime: toDate(s.startTime),
      durationS: round(num(s.duration), 1),
      type: typeof s.setType === "string" ? s.setType : null,
      repetitions: num(s.repetitions),
      weightKg: num(s.weight),
      category,
    };
  });
}

function sessionTimeInZone(msgs: Rec[]): GarminTimeInZone | null {
  const m = msgs.find((x) => x.referenceMesg === "session") ?? null;
  if (!m || !Array.isArray(m.timeInHrZone)) return null;
  return {
    secondsPerZone: (m.timeInHrZone as number[]).map((v) => round(v, 1) ?? 0),
    zoneHighBoundaries: Array.isArray(m.hrZoneHighBoundary) ? (m.hrZoneHighBoundary as number[]) : [],
    calcType: typeof m.hrCalcType === "string" ? m.hrCalcType : null,
    maxHr: num(m.maxHeartRate),
    restingHr: num(m.restingHeartRate),
    thresholdHr: num(m.thresholdHeartRate) || null,
  };
}

function utcOffset(activity: Rec | undefined): string | null {
  const ts = toDate(activity?.timestamp);
  const local = num(activity?.localTimestamp);
  if (!ts || local === null) return null;
  const offsetMin = Math.round((local + FIT_EPOCH_UNIX_S - ts.getTime() / 1000) / 60);
  if (Math.abs(offsetMin) > 14 * 60) return null;
  const sign = offsetMin < 0 ? "-" : "+";
  const abs = Math.abs(offsetMin);
  return `${sign}${String(Math.floor(abs / 60)).padStart(2, "0")}:${String(abs % 60).padStart(2, "0")}`;
}

function deviceNames(devices: Rec[] | undefined): string[] {
  const names = (devices ?? [])
    .map((d) => (typeof d.garminProduct === "string" ? d.garminProduct : null))
    .filter((n): n is string => Boolean(n));
  return [...new Set(names)];
}
