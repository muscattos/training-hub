"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";
import listPlugin from "@fullcalendar/list";
import csLocale from "@fullcalendar/core/locales/cs";
import type { EventClickArg, EventDropArg } from "@fullcalendar/core";
import type { DateClickArg } from "@fullcalendar/interaction";
import { Button } from "@/components/ui/button";
import type { CalendarEvent, CalendarPlan } from "@/lib/calendar/events";
import type { ImportActionState, PlanActionState } from "@/lib/plan/mutations";
import { coachCanEditPlan } from "@/lib/share/plan-edit";
import { useCheckinDots } from "./checkin-dots";
import { PlanDialog, type PlanDraft } from "./plan-dialog";
import { PlanImport } from "./plan-import";
import { PlanView } from "./readonly-calendar";

const today = () => new Date().toLocaleDateString("sv-SE");

export type CoachPlanActions = {
  save: (prev: PlanActionState, form: FormData) => Promise<PlanActionState>;
  remove: (id: string) => Promise<PlanActionState>;
  move: (id: string, date: string) => Promise<PlanActionState>;
  importPlan: (prev: ImportActionState, form: FormData) => Promise<ImportActionState>;
};

/**
 * Calendar for a share link with the "can edit plan" right: the coach adds, edits, moves and deletes
 * runs and imports a sheet. Program sessions and the athlete's own sessions open read-only.
 */
export function CoachCalendar({
  feedUrl,
  activityBase,
  initialDate,
  actions,
}: {
  feedUrl: string;
  activityBase: string;
  initialDate?: string;
  actions: CoachPlanActions;
}) {
  const router = useRouter();
  const calendar = useRef<FullCalendar>(null);
  const [draft, setDraft] = useState<PlanDraft | null>(null);
  const [viewPlan, setViewPlan] = useState<CalendarPlan | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const eventSource = useMemo(() => ({ url: feedUrl, failure: () => setError("Kalendář se nepodařilo načíst.") }), [feedUrl]);
  const { root: dotsRoot, eventsSet, eventDidMount, dayHeaderDidMount } = useCheckinDots();

  useEffect(() => {
    if (window.matchMedia("(max-width: 640px)").matches) calendar.current?.getApi().changeView("listWeek");
  }, []);

  const refetch = () => calendar.current?.getApi().refetchEvents();

  const onEventClick = (info: EventClickArg) => {
    info.jsEvent.preventDefault();
    const props = info.event.extendedProps as CalendarEvent["extendedProps"];
    if (props.kind === "activity") router.push(`${activityBase}${props.activityId}`);
    else if (props.kind === "plan") {
      if (coachCanEditPlan(props.plan)) setDraft({ date: props.plan.date, plan: props.plan });
      else setViewPlan(props.plan);
    }
  };

  const onEventDrop = async (info: EventDropArg) => {
    const props = info.event.extendedProps as CalendarEvent["extendedProps"];
    if (props.kind !== "plan" || !info.event.startStr) return info.revert();
    const r = await actions.move(props.plan.id, info.event.startStr.slice(0, 10));
    if (!r?.ok) {
      info.revert();
      setError(r?.errors.join(" ") ?? "Přesun selhal.");
    } else {
      setError(null);
      refetch();
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-muted-foreground text-sm">
          Můžeš plánovat: klikni na prázdný den pro nový trénink, na plánovaný trénink pro úpravu nebo smazání, přetažením ho přesuneš.
          Jednotky programu a vlastní jednotky jsou jen pro čtení.
        </p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowImport((v) => !v)}>
            Importovat plán
          </Button>
          <Button onClick={() => setDraft({ date: today() })}>Nový plán</Button>
        </div>
      </div>
      {showImport && (
        <div className="rounded-lg border p-4">
          <PlanImport onImported={refetch} importAction={actions.importPlan} />
        </div>
      )}
      {error && <p className="text-destructive text-sm">{error}</p>}
      <div className="th-calendar" ref={dotsRoot}>
        <FullCalendar
          ref={calendar}
          plugins={[dayGridPlugin, listPlugin, interactionPlugin]}
          initialView={initialDate ? "listWeek" : "dayGridMonth"}
          initialDate={initialDate}
          locale={csLocale}
          firstDay={1}
          height="auto"
          headerToolbar={{ left: "prev,next today", center: "title", right: "dayGridMonth,dayGridWeek,listWeek" }}
          buttonText={{ today: "Dnes", month: "Měsíc", week: "Týden", list: "Seznam" }}
          noEventsText="Žádné tréninky"
          events={eventSource}
          eventOrder="order,title"
          dayMaxEvents={4}
          eventStartEditable
          eventDurationEditable={false}
          dateClick={(info: DateClickArg) => setDraft({ date: info.dateStr })}
          eventClick={onEventClick}
          eventsSet={eventsSet}
          eventDidMount={eventDidMount}
          dayHeaderDidMount={dayHeaderDidMount}
          eventDrop={onEventDrop}
        />
      </div>
      <PlanDialog
        draft={draft}
        saveAction={actions.save}
        deleteAction={actions.remove}
        onClose={() => setDraft(null)}
        onSaved={() => {
          setDraft(null);
          refetch();
        }}
      />
      <PlanView plan={viewPlan} activityBase={activityBase} onClose={() => setViewPlan(null)} />
    </div>
  );
}
