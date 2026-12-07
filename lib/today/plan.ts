import type { PlanStatus } from "@/lib/plan/pairing";

/** How far the sets of a planned strength session got: nothing logged, started, or finished. */
export type WorkoutState = "none" | "started" | "finished";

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
  /** Logged sets (workout_logs) for this entry. */
  workout: WorkoutState;
};

export type PlanAction = { href: string; label: string; /** opens the workout mode (strength) */ workout: boolean };

type ActionInput = Pick<TodayPlan, "id" | "date" | "source" | "program_id" | "program_session_id"> & { workout?: WorkoutState };

/** The workout mode of a strength session, or null for entries without one (runs, manual entries). */
function workoutHref(p: ActionInput): string | null {
  if (p.source === "template") return `/sessions/planned/${p.id}/run`;
  if (p.source === "program" && p.program_id && p.program_session_id) {
    return `/programs/${encodeURIComponent(p.program_id)}/session/${encodeURIComponent(p.program_session_id)}`;
  }
  return null;
}

/**
 * Where a planned workout leads: strength sessions open the workout mode ("Pokračovat" when sets are
 * already logged), a finished one and everything else (runs from the coach's plan, manual entries) open
 * their training page in the calendar.
 */
export function planAction(p: ActionInput): PlanAction {
  const href = workoutHref(p);
  if (!href || p.workout === "finished") {
    return { href: `/calendar/${p.id}`, label: p.workout === "finished" ? "Zobrazit" : "Otevřít", workout: false };
  }
  return { href, label: p.workout === "started" ? "Pokračovat" : "Odcvičit", workout: true };
}

/**
 * Status shown on Dnes. A strength session has no watch distance to compare, so a finished log counts
 * as done even when no recording is paired (or the day is over and pairing said "skipped").
 */
export function effectiveStatus(status: PlanStatus, workout: WorkoutState): PlanStatus {
  if (workout === "finished" && (status === "planned" || status === "skipped")) return "done";
  return status;
}

/** Merge logs into one state per plan: finished wins over started. */
export function workoutStates(
  plans: Pick<TodayPlan, "id" | "program_id" | "program_session_id">[],
  logs: { planned_workout_id: string | null; program_id: string | null; session_id: string | null; finished_at: string | null }[],
): Map<string, WorkoutState> {
  const states = new Map<string, WorkoutState>();
  for (const p of plans) {
    let state: WorkoutState = "none";
    for (const l of logs) {
      const mine =
        l.planned_workout_id === p.id ||
        (!!p.program_id && !!p.program_session_id && l.program_id === p.program_id && l.session_id === p.program_session_id);
      if (!mine) continue;
      if (l.finished_at) {
        state = "finished";
        break;
      }
      state = "started";
    }
    states.set(p.id, state);
  }
  return states;
}
