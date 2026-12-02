import Link from "next/link";
import { Check, ChevronRight, Lock } from "lucide-react";
import type { UpcomingSession } from "@/lib/programs/session-db";
import { KIND_LABELS } from "@/lib/programs/summary";
import { cn } from "@/lib/utils";

const dayText = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("cs-CZ", { weekday: "short", day: "numeric", month: "numeric" });

/** Sessions grouped by day; each opens the workout mode. */
export function UpcomingSessions({ sessions, today }: { sessions: UpcomingSession[]; today: string }) {
  const days = [...new Set(sessions.map((s) => s.date))];
  return (
    <div className="flex flex-col gap-3">
      {days.map((d) => (
        <div key={d}>
          <div className={cn("mb-1 text-xs font-semibold tracking-wider uppercase", d === today ? "text-primary" : "text-muted-foreground")}>
            {d === today ? "Dnes · " : ""}
            {dayText(d)}
          </div>
          <ul className="flex flex-col gap-1.5">
            {sessions
              .filter((s) => s.date === d)
              .map((s) => (
                <li key={s.session_id}>
                  <Link
                    href={`/programs/${encodeURIComponent(s.programId)}/session/${encodeURIComponent(s.session_id)}`}
                    className="hover:bg-accent flex items-center gap-3 rounded-xl border p-3"
                  >
                    <span
                      className={cn(
                        "flex size-7 shrink-0 items-center justify-center rounded-full border",
                        s.logged === "finished" && "bg-primary text-primary-foreground border-primary",
                        s.logged === "started" && "border-primary text-primary",
                      )}
                    >
                      {s.logged === "finished" ? <Check className="size-4" /> : s.gate_required && s.gate_required !== "G0" ? <Lock className="size-3.5" /> : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium break-words">{s.title}</span>
                      <span className="text-muted-foreground text-xs">
                        {KIND_LABELS[s.kind] ?? s.kind}
                        {s.duration_min ? ` · ${s.duration_min} min` : ""}
                        {s.logged === "started" ? " · rozpracováno" : ""}
                      </span>
                    </span>
                    <ChevronRight className="text-muted-foreground size-4 shrink-0" />
                  </Link>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
