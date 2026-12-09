"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";
import listPlugin from "@fullcalendar/list";
import csLocale from "@fullcalendar/core/locales/cs";
import type { EventClickArg, EventDropArg } from "@fullcalendar/core";
import type { DateClickArg } from "@fullcalendar/interaction";
import { movePlannedWorkout } from "@/app/(owner)/(plan)/calendar/actions";
import { Button } from "@/components/ui/button";
import type { CalendarEvent } from "@/lib/calendar/events";
import { useCheckinDots } from "./checkin-dots";
import { PlanDialog, type PlanDraft } from "./plan-dialog";
import { PlanImport } from "./plan-import";

const today = () => new Date().toLocaleDateString("sv-SE");

/** `initialDate` (YYYY-MM-DD) opens that week, e.g. from a click in the overview. */
export function TrainingCalendar({ initialDate }: { initialDate?: string }) {
  const router = useRouter();
  const calendar = useRef<FullCalendar>(null);
  const [draft, setDraft] = useState<PlanDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const openCheckin = useCallback((date: string) => router.push(`/checkin?date=${date}`), [router]);
  // Stable source object: a new one on every render would make FullCalendar refetch.
  const eventSource = useMemo(
    () => ({ url: "/api/calendar", failure: () => setError("Kalendář se nepodařilo načíst.") }),
    [],
  );
  const { root: dotsRoot, eventsSet, eventDidMount, dayHeaderDidMount } = useCheckinDots(openCheckin);
  const [showImport, setShowImport] = useState(false);

  // Phones get the list view; the month grid is too narrow for event titles.
  useEffect(() => {
    if (window.matchMedia("(max-width: 640px)").matches) calendar.current?.getApi().changeView("listWeek");
  }, []);

  const refetch = () => calendar.current?.getApi().refetchEvents();

  const onEventClick = (info: EventClickArg) => {
    info.jsEvent.preventDefault();
    const props = info.event.extendedProps as CalendarEvent["extendedProps"];
    if (props.kind === "activity") router.push(`/activity/${props.activityId}`);
    // A plan opens the training itself; moving or editing the entry is "Plánování" there.
    else if (props.kind === "plan") router.push(`/calendar/${props.plan.id}`);
  };

  const onDateClick = (info: DateClickArg) => setDraft({ date: info.dateStr });

  const onEventDrop = async (info: EventDropArg) => {
    const props = info.event.extendedProps as CalendarEvent["extendedProps"];
    if (props.kind !== "plan" || !info.event.startStr) return info.revert();
    const r = await movePlannedWorkout(props.plan.id, info.event.startStr.slice(0, 10));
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
          Klikni na trénink a otevře se. Na prázdný den klikni pro nový plán, plánované tréninky (obrys) jdou přetáhnout na jiný den.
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
          <PlanImport onImported={() => calendar.current?.getApi().refetchEvents()} />
        </div>
      )}
      {error && <p className="text-destructive text-sm">{error}</p>}
      <div className="th-calendar" ref={dotsRoot}>
        <FullCalendar
          ref={calendar}
          plugins={[dayGridPlugin, listPlugin, interactionPlugin]}
          initialView={initialDate ? "dayGridWeek" : "dayGridMonth"}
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
          editable
          eventStartEditable
          eventDurationEditable={false}
          dateClick={onDateClick}
          eventClick={onEventClick}
          eventsSet={eventsSet}
          eventDidMount={eventDidMount}
          dayHeaderDidMount={dayHeaderDidMount}
          eventDrop={onEventDrop}
        />
      </div>
      <PlanDialog
        draft={draft}
        onClose={() => setDraft(null)}
        onSaved={() => {
          setDraft(null);
          refetch();
        }}
      />
    </div>
  );
}
