"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarCog } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CalendarPlan } from "@/lib/calendar/events";
import { PlanDialog, type PlanDraft } from "./plan-dialog";

/** "Plánování" on a training page: move, change or delete the calendar entry (same dialog as in the calendar). */
export function PlanningButton({ plan }: { plan: CalendarPlan }) {
  const router = useRouter();
  const [draft, setDraft] = useState<PlanDraft | null>(null);
  return (
    <>
      <Button variant="outline" onClick={() => setDraft({ date: plan.date, plan })}>
        <CalendarCog /> Plánování
      </Button>
      <PlanDialog
        draft={draft}
        onClose={() => setDraft(null)}
        onSaved={() => {
          setDraft(null);
          router.refresh();
        }}
        onDeleted={() => router.push(`/calendar?date=${plan.date}`)}
      />
    </>
  );
}
