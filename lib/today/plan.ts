import type { PlanStatus } from "@/lib/plan/pairing";

/** One planned workout on the "Dnes" page, from any source (coach's plan, program, own session). */
export type TodayPlan = {
  id: string;
  date: string;
  sport: string;
  title: string;
  description: string | null;
  planned_duration_s: number | null;
  planned_distance_m: number | null;
  status: PlanStatus;
  source: string | null;
  /** Set for source "program": the program and its session, for the workout mode link. */
  program_id: string | null;
  program_session_id: string | null;
};

export type PlanAction = { href: string; label: string; /** opens the workout mode (strength) */ workout: boolean };

/**
 * Where a planned workout leads: strength sessions open the workout mode, everything else (runs from the
 * coach's plan, manual entries) opens the calendar on that day, where it is described and paired.
 */
export function planAction(p: Pick<TodayPlan, "id" | "date" | "source" | "program_id" | "program_session_id">): PlanAction {
  if (p.source === "template") return { href: `/sessions/planned/${p.id}/run`, label: "Odcvičit", workout: true };
  if (p.source === "program" && p.program_id && p.program_session_id) {
    return {
      href: `/programs/${encodeURIComponent(p.program_id)}/session/${encodeURIComponent(p.program_session_id)}`,
      label: "Odcvičit",
      workout: true,
    };
  }
  return { href: `/calendar?date=${p.date}`, label: "V kalendáři", workout: false };
}
