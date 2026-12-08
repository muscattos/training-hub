import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CATEGORY_COLORS } from "@/lib/calendar/category";
import { SERIES, ZONE_COLORS } from "./palette";

const css = readFileSync(join(process.cwd(), "app/globals.css"), "utf8");

describe("TALON palette", () => {
  it("keeps the CSS zone tokens and the TypeScript zone colours in sync", () => {
    ZONE_COLORS.forEach((hex, i) => {
      expect(css).toContain(`--zone-${i}: ${hex};`);
    });
  });

  it("orders the zone ramp from light to dark", () => {
    const lightness = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const zones = ZONE_COLORS.slice(1).map(lightness);
    zones.slice(1).forEach((l, i) => expect(l).toBeLessThan(zones[i]));
  });

  it("colours every activity category from the validated series set", () => {
    const allowed = new Set<string>(Object.values(SERIES));
    Object.values(CATEGORY_COLORS).forEach((c) => expect(allowed.has(c)).toBe(true));
  });
});
