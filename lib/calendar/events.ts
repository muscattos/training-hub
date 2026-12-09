import { NIGHT_HEX } from "@/lib/design/palette";
import { activityLabel } from "@/lib/activities/activity-type";
import { sportLabel } from "@/lib/activities/sports";
import { formatDistance, formatDuration } from "@/lib/format";
import { activityCategory, categoryColor } from "./category";
import { localDay } from "./dates";
import type { WorkoutStructure } from "@/lib/plan/structure";
import { shiftTimeText, type Shift } from "@/lib/work-calendar/ics";

export type PlanStatus = "planned" | "done" | "partial" | "skipped";

export type CalendarActivity = {
  id: string;
  sport: string;
  sub_sport: string | null;
  activity_type: string | null;
  name: string | null;
  start_time: string;
  timezone: string | null;
  elapsed_s: number | null;
  distance_m: number | null;
  planned_workout_id: string | null;
  comment_count?: number;
};

export type CalendarPlan = {
  id: string;
  date: string;
  sport: string;
  title: string;
  description: string | null;
  planned_duration_s: number | null;
  planned_distance_m: number | null;
  target_zone: string | null;
  structure: WorkoutStructure | null;
  status: PlanStatus;
  /** 'template' = a session from the editor (opens its own page with the workout mode). */
  source?: string;
  /** Activities paired with this plan (filled by the query). */
  linked_activity_ids?: string[];
};

export type CalendarEvent = {
  id: string;
  title: string;
  start: string;
  /** Exclusive end day, only for entries over several days (a holiday in the work calendar). */
  end?: string;
  allDay: true;
  /** Order within a day (calendar `eventOrder="order,title"`): the work shift first, then the rest. */
  order: number;
  editable: boolean;
  backgroundColor: string;
  borderColor: string;
  textColor: string;
  classNames: string[];
  display?: "background";
  extendedProps:
    | { kind: "activity"; activityId: string; plannedId: string | null }
    | { kind: "plan"; plan: CalendarPlan }
    | { kind: "checkin"; score: number; level: CheckinDot["level"]; tooltip: string }
    | { kind: "shift"; shift: Shift };
};

/** Readiness of one day, shown as a coloured dot with the score. */
export type CheckinDot = { date: string; score: number; level: "green" | "amber" | "red"; tooltip: string };

/** Status words, for titles and screen readers (the calendar draws the matching icon in CSS). */
export const STATUS_TEXT: Record<PlanStatus, string> = { planned: "naplánováno", done: "splněno", partial: "částečně", skipped: "vynecháno" };

function activitySummary(a: CalendarActivity): string {
  const parts: string[] = [];
  if (a.distance_m && a.distance_m > 0) parts.push(formatDistance(a.distance_m));
  else if (a.elapsed_s) parts.push(formatDuration(a.elapsed_s));
  return parts.join(" · ");
}

export function activityEvent(a: CalendarActivity): CalendarEvent {
  const color = categoryColor(activityCategory(a));
  const label = a.name || activityLabel(a, sportLabel);
  const summary = activitySummary(a);
  const comments = a.comment_count ? ` · 💬 ${a.comment_count}` : "";
  return {
    id: `a:${a.id}`,
    title: `${summary ? `${label} · ${summary}` : label}${comments}`,
    start: localDay(a.start_time, a.timezone),
    allDay: true,
    order: 1,
    editable: false,
    backgroundColor: color,
    borderColor: color,
    textColor: NIGHT_HEX.background,
    classNames: ["th-activity"],
    extendedProps: { kind: "activity", activityId: a.id, plannedId: a.planned_workout_id },
  };
}

export function planEvent(p: CalendarPlan): CalendarEvent {
  const color = categoryColor(p.sport);
  return {
    id: `p:${p.id}`,
    title: p.title, // the status icon is drawn by CSS from the th-plan-<status> class
    start: p.date,
    allDay: true,
    order: 1,
    editable: true,
    backgroundColor: `color-mix(in srgb, ${color} 14%, transparent)`,
    borderColor: color,
    textColor: "inherit",
    classNames: ["th-plan", `th-plan-${p.status}`],
    extendedProps: { kind: "plan", plan: p },
  };
}

export function checkinEvent(c: CheckinDot): CalendarEvent {
  return {
    id: `c:${c.date}`,
    title: String(c.score),
    start: c.date,
    allDay: true,
    order: 1,
    editable: false,
    display: "background",
    backgroundColor: "transparent",
    borderColor: "transparent",
    textColor: "inherit",
    classNames: ["th-checkin", `th-checkin-${c.level}`],
    extendedProps: { kind: "checkin", score: c.score, level: c.level, tooltip: c.tooltip },
  };
}

/** "Směna 06:00–14:00 · Ranní" style line for a shift from the work calendar. */
export function shiftLabel(s: Shift): string {
  return `${shiftTimeText(s)} · ${s.title}`;
}

export function shiftEvent(s: Shift): CalendarEvent {
  return {
    id: `s:${s.id}`,
    title: shiftLabel(s),
    start: s.date,
    ...(s.allDay && s.endDate > s.date ? { end: addDay(s.endDate) } : {}),
    allDay: true,
    order: 0,
    editable: false,
    backgroundColor: "transparent",
    borderColor: "transparent",
    textColor: "inherit",
    classNames: ["th-shift"],
    extendedProps: { kind: "shift", shift: s },
  };
}

function addDay(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** Work shift first (it frames the day), then plans above what was actually done. */
export function buildCalendarEvents(
  activities: CalendarActivity[],
  plans: CalendarPlan[],
  checkins: CheckinDot[] = [],
  shifts: Shift[] = [],
): CalendarEvent[] {
  return [...shifts.map(shiftEvent), ...plans.map(planEvent), ...activities.map(activityEvent), ...checkins.map(checkinEvent)];
}
