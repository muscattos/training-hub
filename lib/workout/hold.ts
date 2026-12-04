/**
 * Timed holds ("60s", "90 s", "2 min/strana") in workout mode: how long, and the steps of one set.
 * A set done on each side runs left → short switch → right, so the phone can stay on the floor.
 */

export type HoldStep = { kind: "hold" | "switch"; seconds: number; side: "L" | "R" | null };

/** Seconds of a timed hold written in the reps column, or null for repetitions ("8", "6/strana", "10 m"). */
export function parseHold(reps: string | null | undefined): number | null {
  if (!reps) return null;
  const m = reps
    .trim()
    .toLowerCase()
    .match(/^(\d+(?:[.,]\d+)?)\s*(s|sec|sek|min)\b/);
  if (!m) return null;
  const n = Number(m[1].replace(",", "."));
  const s = m[2] === "min" ? n * 60 : n;
  return s > 0 && s <= 30 * 60 ? Math.round(s) : null;
}

/** True when the line is done on each side (side column "each" or "/strana" in the reps). */
export const perSide = (side: string | null | undefined, reps: string | null | undefined) =>
  side === "each" || /strana|stranu/i.test(reps ?? "");

export const SWITCH_S = 5;

/** Steps of one set: a single hold, or left, switch, right. */
export function holdSteps(seconds: number, sides: boolean, switchS = SWITCH_S): HoldStep[] {
  if (!sides) return [{ kind: "hold", seconds, side: null }];
  return [
    { kind: "hold", seconds, side: "L" },
    { kind: "switch", seconds: switchS, side: "R" },
    { kind: "hold", seconds, side: "R" },
  ];
}

/** Total time of the steps in seconds. */
export const stepsTotal = (steps: HoldStep[]) => steps.reduce((a, s) => a + s.seconds, 0);

/** Text above the countdown. */
export function stepLabel(step: HoldStep): string {
  if (step.kind === "switch") return "Přepni na pravou stranu";
  return step.side === "L" ? "Levá strana" : step.side === "R" ? "Pravá strana" : "Výdrž";
}
