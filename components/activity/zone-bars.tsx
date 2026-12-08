import { ZONE_LABELS, ZONE_NAMES } from "@/lib/analytics/zones";
import { formatDuration } from "@/lib/format";

export { ZONE_COLORS } from "@/lib/design/palette";
import { ZONE_COLORS } from "@/lib/design/palette";

/** Horizontal bars of time in Z0..Z5 with bpm ranges. */
export function ZoneBars({ seconds, lowerBounds }: { seconds: number[]; lowerBounds: number[] }) {
  const total = seconds.reduce((a, b) => a + b, 0);
  if (total <= 0) return <p className="text-muted-foreground text-sm">V záznamu není tep.</p>;
  const range = (i: number) => {
    if (i === 0) return `< ${lowerBounds[0]}`;
    if (i === lowerBounds.length) return `≥ ${lowerBounds[i - 1]}`;
    return lowerBounds[i - 1] === 0 ? `< ${lowerBounds[i]}` : `${lowerBounds[i - 1]}–${lowerBounds[i] - 1}`;
  };
  return (
    <div className="flex flex-col gap-1.5 text-sm tabular-nums">
      {seconds.map((s, i) => {
        // with LTHR zones Z1 starts at 0 bpm, so Z0 cannot occur – hide it
        if (i === 0 && lowerBounds[0] === 0) return null;
        const pct = (s / total) * 100;
        return (
          <div key={i} className="grid grid-cols-[7.5rem_1fr_4.5rem_3rem] items-center gap-2 sm:grid-cols-[11rem_1fr_5rem_3rem]">
            <div className="truncate">
              <span className="font-medium">{ZONE_NAMES[i]}</span>{" "}
              <span className="text-muted-foreground text-xs">{range(i)}</span>
            </div>
            <div className="bg-muted h-3 overflow-hidden rounded" title={ZONE_LABELS[ZONE_NAMES[i]]}>
              <div className="h-full rounded" style={{ width: `${pct}%`, background: ZONE_COLORS[i] }} />
            </div>
            <div className="text-right">{formatDuration(s)}</div>
            <div className="text-muted-foreground text-right text-xs">{Math.round(pct)} %</div>
          </div>
        );
      })}
    </div>
  );
}
