import { Check, CircleDashed, X } from "lucide-react";
import type { PlanStatus } from "@/lib/plan/pairing";
import { cn } from "@/lib/utils";

const MARK = {
  done: { Icon: Check, cls: "text-success", label: "splněno" },
  partial: { Icon: CircleDashed, cls: "text-warning", label: "částečně" },
  skipped: { Icon: X, cls: "text-destructive", label: "vynecháno" },
} as const;

/** Drawn status icon for a planned workout (nothing while it is still planned). */
export function StatusMark({ status, className }: { status: PlanStatus; className?: string }) {
  if (status === "planned") return null;
  const { Icon, cls, label } = MARK[status];
  return <Icon className={cn("inline size-4 shrink-0", cls, className)} strokeWidth={2.5} aria-label={label} role="img" />;
}
