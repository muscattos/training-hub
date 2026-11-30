/** Normalised output of a decoded FIT file, independent of the database. */

/** Columnar time series. Every array has the same length as `t`; missing samples are null. */
export type Streams = {
  /** Seconds since activity start. */
  t: number[];
  /** Cumulative distance in metres. */
  dist?: (number | null)[];
  /** Heart rate, bpm. */
  hr?: (number | null)[];
  /** Speed, m/s. */
  speed?: (number | null)[];
  /** Altitude, m. */
  alt?: (number | null)[];
  /** Latitude / longitude in degrees. */
  lat?: (number | null)[];
  lon?: (number | null)[];
  /** Cadence: steps/min for foot sports, rpm for cycling. */
  cad?: (number | null)[];
  /** Temperature, °C. */
  temp?: (number | null)[];
  /** Respiration rate, breaths/min. */
  resp?: (number | null)[];
  /** Running dynamics (HRM-Pro Plus). */
  gct?: (number | null)[]; // ground contact time, ms
  gctBal?: (number | null)[]; // left share of GCT, %
  vo?: (number | null)[]; // vertical oscillation, mm
  vr?: (number | null)[]; // vertical ratio, %
  stepLen?: (number | null)[]; // step length, mm
  /** Running power, W (only when the file contains it). */
  power?: (number | null)[];
};

export type StreamKey = Exclude<keyof Streams, "t">;

export type ParsedLap = {
  idx: number;
  startOffsetS: number;
  elapsedS: number | null;
  distanceM: number | null;
  avgHr: number | null;
  maxHr: number | null;
  avgSpeed: number | null;
  avgCadence: number | null;
  ascentM: number | null;
  avgGctMs: number | null;
  trigger: string | null;
};

export type ParsedSet = {
  startTime: Date | null;
  durationS: number | null;
  type: string | null; // 'active' | 'rest'
  repetitions: number | null;
  weightKg: number | null;
  category: string | null;
};

/** Garmin's own time-in-zone for the whole session, used to validate our analytics. */
export type GarminTimeInZone = {
  secondsPerZone: number[];
  zoneHighBoundaries: number[];
  calcType: string | null;
  maxHr: number | null;
  restingHr: number | null;
  thresholdHr: number | null;
};

export type ParsedActivity = {
  sport: string;
  subSport: string | null;
  /** Watch sport profile name, e.g. "Trailový běh". */
  profileName: string | null;
  startTime: Date;
  /** UTC offset at the start, e.g. "+01:00". */
  timezone: string | null;
  elapsedS: number | null;
  timerS: number | null;
  movingS: number | null;
  distanceM: number | null;
  ascentM: number | null;
  descentM: number | null;
  avgHr: number | null;
  maxHr: number | null;
  avgSpeed: number | null;
  maxSpeed: number | null;
  avgCadence: number | null;
  calories: number | null;
  teAerobic: number | null;
  teAnaerobic: number | null;
  hasGps: boolean;
  hasRunningDynamics: boolean;
  hasPower: boolean;
  /** Manual entry from Garmin Connect: summary only, no time series. */
  isManual: boolean;
  devices: string[];
  laps: ParsedLap[];
  sets: ParsedSet[];
  streams: Streams;
  garminTimeInZone: GarminTimeInZone | null;
};
