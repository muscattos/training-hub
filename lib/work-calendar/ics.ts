/**
 * Minimal iCalendar (RFC 5545) reader for a work calendar feed (Google Calendar "secret address in iCal format").
 * Turns VEVENTs into shifts in Prague local time for a range of days, including simple repeats
 * (RRULE DAILY / WEEKLY with BYDAY / MONTHLY / YEARLY, INTERVAL, COUNT, UNTIL), EXDATE, moved or
 * cancelled single occurrences (RECURRENCE-ID) and cancelled events. Pure functions, no I/O.
 */

export const LOCAL_TZ = "Europe/Prague";

export type Shift = {
  /** UID + occurrence, stable for React keys */
  id: string;
  title: string;
  /** Prague day the shift starts (YYYY-MM-DD) */
  date: string;
  /** Last Prague day it touches (inclusive). Same as date for an ordinary shift, the next day for a night shift. */
  endDate: string;
  /** "06:00" / "14:00"; null for all-day entries (holiday, day off) */
  startTime: string | null;
  endTime: string | null;
  allDay: boolean;
  location: string | null;
};

type Wall = { y: number; m: number; d: number; h: number; mi: number; s: number };
type DateValue = { kind: "date"; wall: Wall } | { kind: "time"; wall: Wall; tz: string };
type Prop = { name: string; params: Record<string, string>; value: string };
type RawEvent = Map<string, Prop[]>;

const MAX_OCCURRENCES = 5000;

// ---------- lines and properties ----------

function unfold(text: string): string[] {
  return text.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "").split("\n");
}

function parseLine(line: string): Prop | null {
  let inQuotes = false;
  let colon = -1;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') inQuotes = !inQuotes;
    else if (c === ":" && !inQuotes) {
      colon = i;
      break;
    }
  }
  if (colon < 0) return null;
  const [rawName, ...rawParams] = line.slice(0, colon).split(";");
  const params: Record<string, string> = {};
  for (const p of rawParams) {
    const eq = p.indexOf("=");
    if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1).replace(/^"|"$/g, "");
  }
  return { name: rawName.toUpperCase(), params, value: line.slice(colon + 1) };
}

export function unescapeText(v: string): string {
  return v.replace(/\\([\\;,nN])/g, (_, c: string) => (c === "n" || c === "N" ? "\n" : c));
}

function readEvents(text: string): RawEvent[] {
  const events: RawEvent[] = [];
  let current: RawEvent | null = null;
  let depth = 0; // nested components inside a VEVENT (VALARM) are skipped
  for (const line of unfold(text)) {
    const prop = parseLine(line.trimEnd());
    if (!prop) continue;
    if (prop.name === "BEGIN") {
      if (current) depth++;
      else if (prop.value.toUpperCase() === "VEVENT") current = new Map();
      continue;
    }
    if (prop.name === "END") {
      if (current && depth > 0) depth--;
      else if (current && prop.value.toUpperCase() === "VEVENT") {
        events.push(current);
        current = null;
      }
      continue;
    }
    if (current && depth === 0) {
      const list = current.get(prop.name) ?? [];
      list.push(prop);
      current.set(prop.name, list);
    }
  }
  return events;
}

const first = (e: RawEvent, name: string) => e.get(name)?.[0] ?? null;

// ---------- dates and time zones ----------

function validTz(tz: string | undefined): string {
  if (!tz) return LOCAL_TZ;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return LOCAL_TZ; // a Windows-style name or a custom VTIMEZONE: assume the user's own zone
  }
}

/** One value of DTSTART / DTEND / EXDATE / RECURRENCE-ID / UNTIL. */
export function parseDateValue(value: string, params: Record<string, string> = {}): DateValue | null {
  const m = value.trim().match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return null;
  const wall: Wall = { y: +m[1], m: +m[2], d: +m[3], h: +(m[4] ?? 0), mi: +(m[5] ?? 0), s: +(m[6] ?? 0) };
  if (!m[4] || params.VALUE === "DATE") return { kind: "date", wall: { ...wall, h: 0, mi: 0, s: 0 } };
  return { kind: "time", wall, tz: m[7] ? "UTC" : validTz(params.TZID) };
}

const wallMs = (w: Wall) => Date.UTC(w.y, w.m - 1, w.d, w.h, w.mi, w.s);

function partsIn(ms: number, tz: string): Wall {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(ms));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return { y: get("year"), m: get("month"), d: get("day"), h: get("hour"), mi: get("minute"), s: get("second") };
}

/** UTC instant of a wall-clock time in a time zone (DST aware). */
export function zonedToUtc(w: Wall, tz: string): number {
  if (tz === "UTC") return wallMs(w);
  const guess = wallMs(w);
  const offset1 = wallMs(partsIn(guess, tz)) - guess;
  const ms = guess - offset1;
  const offset2 = wallMs(partsIn(ms, tz)) - ms;
  return guess - offset2;
}

const pad = (n: number) => String(n).padStart(2, "0");
const dayOf = (w: Wall) => `${w.y}-${pad(w.m)}-${pad(w.d)}`;
const timeOf = (w: Wall) => `${pad(w.h)}:${pad(w.mi)}`;

function addDaysWall(w: Wall, n: number): Wall {
  const d = new Date(Date.UTC(w.y, w.m - 1, w.d + n));
  return { ...w, y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
}

function addMonthsWall(w: Wall, n: number): Wall | null {
  const total = w.y * 12 + (w.m - 1) + n;
  const y = Math.floor(total / 12);
  const m = (total % 12) + 1;
  const d = new Date(Date.UTC(y, m - 1, w.d));
  return d.getUTCMonth() === m - 1 ? { ...w, y, m } : null; // 31st in a 30-day month: no occurrence
}

const weekday = (w: Wall) => (new Date(Date.UTC(w.y, w.m - 1, w.d)).getUTCDay() + 6) % 7; // Monday = 0
const WEEKDAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];

/** Duration like PT8H30M, P1D, P1W in ms. */
export function parseDuration(v: string): number | null {
  const m = v.trim().match(/^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  if (!m) return null;
  const ms = ((+(m[2] ?? 0) * 7 + +(m[3] ?? 0)) * 86400 + +(m[4] ?? 0) * 3600 + +(m[5] ?? 0) * 60 + +(m[6] ?? 0)) * 1000;
  return m[1] === "-" ? -ms : ms;
}

// ---------- recurrence ----------

type Rule = { freq: string; interval: number; count: number | null; until: DateValue | null; byDay: number[] };

function parseRule(v: string): Rule | null {
  const parts = Object.fromEntries(
    v.split(";").map((p) => {
      const [k, val] = p.split("=");
      return [k.toUpperCase(), val ?? ""];
    }),
  );
  if (!parts.FREQ) return null;
  return {
    freq: parts.FREQ.toUpperCase(),
    interval: Math.max(1, Number(parts.INTERVAL) || 1),
    count: parts.COUNT ? Number(parts.COUNT) : null,
    until: parts.UNTIL ? parseDateValue(parts.UNTIL) : null,
    byDay: (parts.BYDAY ?? "")
      .split(",")
      .map((d) => WEEKDAYS.indexOf(d.replace(/^[+-]?\d+/, "").toUpperCase()))
      .filter((i) => i >= 0),
  };
}

/** Start walls of all occurrences of a repeating event, from DTSTART up to (and including) `lastDay`. */
function occurrences(start: Wall, rule: Rule, lastDay: string, isBeforeUntil: (w: Wall) => boolean): Wall[] {
  const out: Wall[] = [];
  const startDay = dayOf(start);
  const push = (w: Wall) => {
    if (rule.count != null && out.length >= rule.count) return false;
    if (!isBeforeUntil(w) || dayOf(w) > lastDay) return false;
    out.push(w);
    return true;
  };
  if (rule.freq === "DAILY") {
    for (let k = 0; k < MAX_OCCURRENCES; k++) if (!push(addDaysWall(start, k * rule.interval))) break;
  } else if (rule.freq === "WEEKLY") {
    const days = (rule.byDay.length ? rule.byDay : [weekday(start)]).slice().sort((a, b) => a - b);
    const monday = addDaysWall(start, -weekday(start));
    outer: for (let k = 0; k < MAX_OCCURRENCES; k++) {
      const weekStart = addDaysWall(monday, k * 7 * rule.interval);
      for (const wd of days) {
        const w = addDaysWall(weekStart, wd);
        if (dayOf(w) < startDay) continue;
        if (!push(w)) break outer;
      }
    }
  } else if (rule.freq === "MONTHLY" || rule.freq === "YEARLY") {
    const step = rule.freq === "MONTHLY" ? rule.interval : rule.interval * 12;
    for (let k = 0; k < MAX_OCCURRENCES; k++) {
      const w = addMonthsWall(start, k * step);
      if (!w) continue;
      if (!push(w)) break;
    }
  } else {
    out.push(start); // HOURLY etc.: not used for shifts, show the first one only
  }
  return out;
}

// ---------- events to shifts ----------

type Instance = { uid: string; title: string; location: string | null; start: DateValue; durationMs: number };

/** Identity of one occurrence (for EXDATE / RECURRENCE-ID matching). */
function occurrenceKey(v: DateValue): string {
  return v.kind === "date" ? dayOf(v.wall) : String(zonedToUtc(v.wall, v.tz));
}

function toShift(i: Instance, key: string): Shift {
  if (i.start.kind === "date") {
    const days = Math.max(1, Math.round(i.durationMs / 86_400_000));
    return {
      id: `${i.uid}|${key}`,
      title: i.title,
      date: dayOf(i.start.wall),
      endDate: dayOf(addDaysWall(i.start.wall, days - 1)),
      startTime: null,
      endTime: null,
      allDay: true,
      location: i.location,
    };
  }
  const startMs = zonedToUtc(i.start.wall, i.start.tz);
  const s = partsIn(startMs, LOCAL_TZ);
  // The end minute itself does not belong to the shift: 22:00–06:00 ends on the next day, 06:00–24:00 on the same day.
  const e = partsIn(startMs + i.durationMs, LOCAL_TZ);
  const lastTouched = partsIn(startMs + Math.max(0, i.durationMs - 1), LOCAL_TZ);
  return {
    id: `${i.uid}|${key}`,
    title: i.title,
    date: dayOf(s),
    endDate: dayOf(lastTouched),
    startTime: timeOf(s),
    endTime: timeOf(e),
    allDay: false,
    location: i.location,
  };
}

/**
 * Shifts that touch Prague days [startDay, endDay) (end exclusive), sorted by start.
 * Unknown or broken entries are skipped instead of failing the whole calendar.
 */
export function shiftsInRange(ics: string, startDay: string, endDay: string): Shift[] {
  const raw = readEvents(ics);
  // A day of margin for time zones and night shifts that started the day before.
  const lastDay = dayOf(addDaysWall(parseDateValue(endDay.replaceAll("-", ""))!.wall, 1));

  const overrides = new Map<string, Map<string, RawEvent>>(); // uid → occurrence key → override
  for (const e of raw) {
    const rid = first(e, "RECURRENCE-ID");
    const uid = first(e, "UID")?.value;
    const v = rid && parseDateValue(rid.value, rid.params);
    if (!uid || !v) continue;
    const map = overrides.get(uid) ?? new Map();
    map.set(occurrenceKey(v), e);
    overrides.set(uid, map);
  }

  const shifts: Shift[] = [];
  const add = (e: RawEvent, uid: string, start: DateValue, durationMs: number, key: string) => {
    if (first(e, "STATUS")?.value.toUpperCase() === "CANCELLED") return;
    const summary = first(e, "SUMMARY");
    const location = first(e, "LOCATION");
    shifts.push(
      toShift(
        {
          uid,
          title: summary ? unescapeText(summary.value).trim() || "Směna" : "Směna",
          location: location ? unescapeText(location.value).trim() || null : null,
          start,
          durationMs,
        },
        key,
      ),
    );
  };

  for (const e of raw) {
    if (first(e, "RECURRENCE-ID")) continue; // handled through its series
    const uid = first(e, "UID")?.value ?? `noid-${shifts.length}`;
    const dtstart = first(e, "DTSTART");
    const start = dtstart && parseDateValue(dtstart.value, dtstart.params);
    if (!start) continue;
    const durationMs = eventDuration(e, start);
    const rrule = first(e, "RRULE");
    const rule = rrule ? parseRule(rrule.value) : null;
    if (!rule) {
      add(e, uid, start, durationMs, occurrenceKey(start));
      continue;
    }
    const exdates = new Set(
      (e.get("EXDATE") ?? []).flatMap((p) =>
        p.value.split(",").flatMap((v) => {
          const d = parseDateValue(v, p.params);
          return d ? [occurrenceKey(d)] : [];
        }),
      ),
    );
    const untilMs = rule.until ? (rule.until.kind === "date" ? null : zonedToUtc(rule.until.wall, rule.until.tz)) : null;
    const untilDay = rule.until?.kind === "date" ? dayOf(rule.until.wall) : null;
    const isBeforeUntil = (w: Wall) =>
      untilDay ? dayOf(w) <= untilDay : untilMs == null || (start.kind === "date" ? wallMs(w) : zonedToUtc(w, start.tz)) <= untilMs;
    const seriesOverrides = overrides.get(uid);
    for (const w of occurrences(start.wall, rule, lastDay, isBeforeUntil)) {
      const occ: DateValue = start.kind === "date" ? { kind: "date", wall: w } : { kind: "time", wall: w, tz: start.tz };
      const key = occurrenceKey(occ);
      if (exdates.has(key)) continue;
      const override = seriesOverrides?.get(key);
      if (override) {
        const ds = first(override, "DTSTART");
        const os = ds && parseDateValue(ds.value, ds.params);
        if (os) add(override, uid, os, eventDuration(override, os), key);
        continue;
      }
      add(e, uid, occ, durationMs, key);
    }
  }

  return shifts
    .filter((s) => s.date < endDay && s.endDate >= startDay)
    .sort((a, b) => (a.date + (a.startTime ?? "")).localeCompare(b.date + (b.startTime ?? "")));
}

function eventDuration(e: RawEvent, start: DateValue): number {
  const dtend = first(e, "DTEND");
  const end = dtend && parseDateValue(dtend.value, dtend.params);
  if (end) {
    const startMs = start.kind === "date" ? wallMs(start.wall) : zonedToUtc(start.wall, start.tz);
    const endMs = end.kind === "date" ? wallMs(end.wall) : zonedToUtc(end.wall, end.tz);
    if (endMs >= startMs) return endMs - startMs;
  }
  const dur = first(e, "DURATION");
  const d = dur && parseDuration(dur.value);
  if (d != null && d >= 0) return d;
  return start.kind === "date" ? 86_400_000 : 0;
}

/** "06:00–14:00", "22:00–06:00 (do dalšího dne)", "celý den". */
export function shiftTimeText(s: Shift): string {
  if (s.allDay) return s.endDate > s.date ? "více dní" : "celý den";
  const next = s.endDate > s.date ? " (do dalšího dne)" : "";
  return s.startTime === s.endTime ? (s.startTime ?? "") : `${s.startTime}–${s.endTime}${next}`;
}

/** Shifts that touch a given day (a night shift from the evening before counts too). */
export function shiftsOn(shifts: Shift[], day: string): Shift[] {
  return shifts.filter((s) => s.date <= day && s.endDate >= day);
}
