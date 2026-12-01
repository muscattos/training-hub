"use client";

import { useMemo } from "react";
import { regionKey, regionLabel } from "@/lib/checkin/body";
import type { Pain } from "@/lib/checkin/score";
import { cn } from "@/lib/utils";
import { LEFT_DRAWN_SIDE, MIRROR, SHAPES, type View } from "./body-paths";

const OTHER = { l: "r", r: "l" } as const;

/**
 * One view of the body map. Tapping a region calls onSelect; regions with a pain
 * are filled dark green, deeper with higher intensity, and the active one gets an accent outline.
 */
export function BodyFigure({
  view,
  pains,
  active,
  onSelect,
  readOnly = false,
  className,
}: {
  view: View;
  pains: Pain[];
  active?: string | null;
  onSelect?: (region: string) => void;
  readOnly?: boolean;
  className?: string;
}) {
  const byRegion = useMemo(() => new Map(pains.map((p) => [p.region, p])), [pains]);
  const shapes = SHAPES[view];
  const leftSide = LEFT_DRAWN_SIDE[view];

  const region = (key: string, d: string, transform?: string) => {
    const pain = byRegion.get(key);
    const isActive = active === key;
    const label = regionLabel(key);
    return (
      <path
        key={`${key}-${transform ?? ""}`}
        d={d}
        transform={transform}
        data-region={key}
        role={readOnly ? undefined : "button"}
        tabIndex={readOnly ? undefined : 0}
        aria-label={pain ? `${label}, bolest ${pain.intensity}/10` : label}
        aria-pressed={readOnly ? undefined : Boolean(pain)}
        onClick={readOnly ? undefined : () => onSelect?.(key)}
        onKeyDown={
          readOnly
            ? undefined
            : (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect?.(key);
                }
              }
        }
        className={cn("th-body-region", pain && "is-pain", isActive && "is-active", readOnly && "is-readonly")}
        style={pain ? ({ "--pain": `${40 + pain.intensity * 6}%` } as React.CSSProperties) : undefined}
      >
        <title>{pain ? `${label} · ${pain.intensity}/10` : label}</title>
      </path>
    );
  };

  return (
    <svg viewBox="0 0 200 400" className={cn("th-body h-auto w-full select-none", className)} aria-label={view === "front" ? "Postava zepředu" : "Postava zezadu"}>
      {shapes.central.map((s) => region(s.part, s.d))}
      {shapes.paired.map((s) => region(regionKey(s.part, leftSide), s.d))}
      {shapes.paired.map((s) => region(regionKey(s.part, OTHER[leftSide]), s.d, MIRROR))}
      {/* Which side is which: "P" = athlete's right */}
      <text x="18" y="24" className="th-body-side">
        {leftSide === "r" ? "P" : "L"}
      </text>
      <text x="182" y="24" textAnchor="end" className="th-body-side">
        {leftSide === "r" ? "L" : "P"}
      </text>
    </svg>
  );
}
