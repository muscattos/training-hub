import { TALON_MARK_PATH } from "@/lib/brand";
import { cn } from "@/lib/utils";

/** The TALON claw. Inherits `currentColor`, so it works on any surface and in monochrome. */
export function TalonMark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="currentColor"
      className={cn("size-6 shrink-0", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <path d={TALON_MARK_PATH} />
    </svg>
  );
}
