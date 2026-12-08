"use client";

import { goodnessColor, SCALE_TEXT } from "@/lib/checkin/labels";
import { cn } from "@/lib/utils";

/** Mouth curvature for answers 1–5: frown → big smile. */
const MOUTH = [-7, -3.5, 0, 4, 7.5];

export function Face({ value, size = 40, active = true }: { value: number; size?: number; active?: boolean }) {
  const curve = MOUTH[value - 1] ?? 0;
  const color = goodnessColor((value - 1) / 4);
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden>
      <circle cx="20" cy="20" r="17" fill={active ? color : "transparent"} fillOpacity={active ? 0.22 : 0} stroke={active ? color : "currentColor"} strokeWidth="2" />
      {value === 5 ? (
        <>
          <path d="M12.5 16.5 q2 -3 4 0" fill="none" stroke={active ? color : "currentColor"} strokeWidth="2" strokeLinecap="round" />
          <path d="M23.5 16.5 q2 -3 4 0" fill="none" stroke={active ? color : "currentColor"} strokeWidth="2" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="14.5" cy="16" r="1.9" fill={active ? color : "currentColor"} />
          <circle cx="25.5" cy="16" r="1.9" fill={active ? color : "currentColor"} />
        </>
      )}
      <path
        d={`M12.5 ${26 - curve / 3} Q20 ${26 + curve} 27.5 ${26 - curve / 3}`}
        fill={value === 5 && active ? color : "none"}
        fillOpacity={0.35}
        stroke={active ? color : "currentColor"}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Five tappable faces for mood. */
export function MoodPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <span className="text-sm font-medium">{SCALE_TEXT.mood.label}</span>
        <span className="text-sm font-semibold" style={{ color: goodnessColor((value - 1) / 4) }}>
          {SCALE_TEXT.mood.answers[value - 1]}
        </span>
      </div>
      <div role="radiogroup" aria-label="Nálada" className="flex justify-between gap-1">
        {[1, 2, 3, 4, 5].map((v) => {
          const selected = v === value;
          return (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={SCALE_TEXT.mood.answers[v - 1]}
              onClick={() => onChange(v)}
              className={cn(
                "text-muted-foreground flex flex-1 justify-center rounded-lg py-1.5 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                selected ? "bg-accent scale-110" : "opacity-60 hover:opacity-100",
              )}
            >
              <Face value={v} size={selected ? 44 : 38} active={selected} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
