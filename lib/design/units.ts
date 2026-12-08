/**
 * Splits a formatted readout into its number and unit, so the unit can be set smaller:
 * "12,4 km" → { number: "12,4", unit: "km" }, "4:35 /km" → { number: "4:35", unit: "/km" },
 * "1:19:26" → { number: "1:19:26", unit: "" }. Anything that does not start with a number
 * ("–", "Z3", "Připravený") comes back whole as the number.
 */
export function splitUnit(value: string): { number: string; unit: string } {
  const m = /^([−+-]?\d[\d\s .,:]*?)\s*([^\d\s][^\d]*)?$/.exec(value.trim());
  if (!m || !m[2]) return { number: value, unit: "" };
  return { number: m[1].trim(), unit: m[2].trim() };
}
