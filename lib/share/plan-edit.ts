/**
 * What a coach may change through a share link with the "can edit plan" right: entries of the
 * running plan (added by hand or imported from Excel). Program sessions and the athlete's own
 * sessions stay the athlete's; the coach only sees them.
 */
export const COACH_PLAN_SOURCES = ["manual", "excel"] as const;

export function coachCanEditPlan(plan: { source?: string | null }): boolean {
  return (COACH_PLAN_SOURCES as readonly string[]).includes(plan.source ?? "manual");
}

/** The share_links row says whether the link may edit the plan; missing column (before the migration) = no. */
export function linkCanEditPlan(row: Record<string, unknown>): boolean {
  return row.can_edit_plan === true;
}
