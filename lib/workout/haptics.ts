/**
 * A short haptic tick when a set is marked done (Android; iOS Safari has no Vibration API and ignores it).
 * Skipped when the user asked for reduced motion.
 */
export function tick(): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  navigator.vibrate(12);
}
