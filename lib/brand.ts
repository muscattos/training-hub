import { NIGHT_HEX } from "@/lib/design/palette";

/**
 * TALON brand constants shared by React components, the generated app icons, the manifest
 * and the offline page. The mark is one geometric claw: straight base on the left, hooked tip
 * at the bottom right. Drawn on a 32×32 grid so it stays crisp at 16 px.
 */
export const APP_NAME = "Talon";

export const TALON_MARK_PATH =
  "M2 8.5C11 2 25 5 28 19C29 23 28.4 26.5 26.8 29.6C25.8 22.2 21.4 16.6 14.2 15.4C9.6 14.6 5.4 15.6 2 17.6Z";

/** Hex mirrors of the theme tokens, for places that cannot read CSS variables (icons, manifest, e-mail). */
export const BRAND_HEX = {
  /** --background, night theme */
  night: NIGHT_HEX.background,
  /** --primary, night theme: raptor amber */
  amber: NIGHT_HEX.primary,
  /** --primary-foreground, night theme */
  amberInk: NIGHT_HEX.primaryForeground,
  /** --primary, daylight theme */
  bronze: "#9d6311",
} as const;
