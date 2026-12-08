/**
 * TALON data colours for places that cannot use CSS variables: canvas charts (uPlot), the Leaflet
 * map, inline SVG built on the server and the e-mail. CSS twins live in app/globals.css
 * (`--zone-*`); `palette.test.ts` keeps both in sync.
 *
 * Every set here was checked with the dataviz skill's palette validator (scripts/validate_palette.js):
 *  - zones: ordinal ramp, one hue (red, 32° spread), monotone lightness, clears both surfaces;
 *  - categorical: the validated reference order (adjacent CVD ΔE ≥ 10, normal-vision ΔE ≥ 20).
 */

/** Heart-rate zones, index 0 = below Z1, then Z1 … Z5 from light to dark. Same values on both themes. */
export const ZONE_COLORS = ["#8a8b80", "#ed9a9a", "#e57573", "#d64f4e", "#be2e31", "#9b1e22"] as const;

/** Categorical series, fixed order (never cycled). */
export const SERIES = {
  blue: "#338ced",
  orange: "#e76624",
  aqua: "#00a888",
  yellow: "#d28e05",
  magenta: "#e24d8b",
  green: "#0aac23",
  violet: "#9887ef",
  red: "#eb6263",
  /** "other" / unknown, never a ninth hue */
  gray: "#8a8b80",
} as const;

/** Status colours as hex, for the e-mail (the web uses var(--success) etc. so it follows the theme). */
export const STATUS_HEX = {
  success: "#66cb79",
  warning: "#f4a25c",
  danger: "#f75d59",
  info: "#65b4e9",
} as const;

/** Night-theme neutrals as hex (e-mail, offline page). Mirrors :root[data-theme="dark"]. */
export const NIGHT_HEX = {
  background: "#0e0f0b",
  card: "#171814",
  muted: "#20211c",
  border: "#2d2e29",
  foreground: "#f0eee9",
  mutedForeground: "#acaba2",
  primary: "#f6b84d",
  primaryForeground: "#22190a",
} as const;
