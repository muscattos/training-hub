"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import listPlugin from "@fullcalendar/list";
import csLocale from "@fullcalendar/core/locales/cs";
import type { EventClickArg } from "@fullcalendar/core";
import { Button } from "@/components/ui/button";
import { categoryLabel } from "@/lib/calendar/category";
import type { CalendarEvent, CalendarPlan } from "@/lib/calendar/events";
import { StatusMark } from "@/components/today/status-mark";
import { useCheckinDots } from "./checkin-dots";
import { formatDistance, formatDuration } from "@/lib/format";
import { StructureView } from "./structure-view";

/** Calendar for the shared link: no drag & drop, no editing, plan opens read-only. */
export function ReadonlyCalendar({
  feedUrl,
  activityBase,
  initialDate,
}: {
  feedUrl: string;
  activityBase: string;
  /** YYYY-MM-DD: open that week in the list view. */
  initialDate?: string;
}) {
  const router = useRouter();
  const calendar = useRef<FullCalendar>(null);
  const [plan, setPlan] = useState<CalendarPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Stable source object: a new one on every render would make FullCalendar refetch.
  const eventSource = useMemo(
    () => ({ url: feedUrl, failure: () => setError("Kalendář se nepodařilo načíst.") }),
    [feedUrl],
  );
  const { root: dotsRoot, eventsSet, eventDidMount, dayHeaderDidMount } = useCheckinDots();

  useEffect(() => {
    if (window.matchMedia("(max-width: 640px)").matches) calendar.current?.getApi().changeView("listWeek");
  }, []);

  const onEventClick = (info: EventClickArg) => {
    info.jsEvent.preventDefault();
    const props = info.event.extendedProps as CalendarEvent["extendedProps"];
    if (props.kind === "activity") router.push(`${activityBase}${props.activityId}`);
    else if (props.kind === "plan") setPlan(props.plan);
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground text-sm">Plánované tréninky mají obrys, odjeté plnou barvu. Klikem otevřeš detail.</p>
      {error && <p className="text-destructive text-sm">{error}</p>}
      <div className="th-calendar" ref={dotsRoot}>
        <FullCalendar
          ref={calendar}
          plugins={[dayGridPlugin, listPlugin]}
          initialView={initialDate ? "listWeek" : "dayGridMonth"}
          initialDate={initialDate}
          locale={csLocale}
          firstDay={1}
          height="auto"
          headerToolbar={{ left: "prev,next today", center: "title", right: "dayGridMonth,listWeek" }}
          buttonText={{ today: "Dnes", month: "Měsíc", list: "Seznam" }}
          noEventsText="Žádné tréninky"
          events={eventSource}
          eventDataTransform={(e) => ({ ...e, editable: false })}
          eventOrder="order,title"
          dayMaxEvents={4}
          editable={false}
          eventClick={onEventClick}
          eventsSet={eventsSet}
          eventDidMount={eventDidMount}
          dayHeaderDidMount={dayHeaderDidMount}
        />
      </div>
      <PlanView plan={plan} activityBase={activityBase} onClose={() => setPlan(null)} />
    </div>
  );
}

export function PlanView({ plan, activityBase, onClose }: { plan: CalendarPlan | null; activityBase: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (plan && !d.open) d.showModal();
    if (!plan && d.open) d.close();
  }, [plan]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="plan-view-title"
      className="bg-background text-foreground m-auto w-[min(32rem,calc(100vw-2rem))] rounded-lg border p-0 shadow-xl backdrop:bg-black/50"
    >
      {plan && (
        <div className="flex flex-col gap-3 p-5">
          <div>
            <h2 id="plan-view-title" className="font-display text-xl font-semibold">
              <StatusMark status={plan.status} className="mr-1.5 size-5 align-[-0.15em]" />
              {plan.title}
            </h2>
            <p className="text-muted-foreground text-sm">
              {new Date(`${plan.date}T12:00:00Z`).toLocaleDateString("cs-CZ", { weekday: "long", day: "numeric", month: "numeric" })}{" "}
              · {categoryLabel(plan.sport)}
            </p>
          </div>
          <dl className="grid grid-cols-3 gap-2 text-sm">
            <div>
              <dt className="text-muted-foreground text-xs">Trvání</dt>
              <dd>{plan.planned_duration_s ? formatDuration(plan.planned_duration_s) : "–"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">Vzdálenost</dt>
              <dd>{plan.planned_distance_m ? formatDistance(plan.planned_distance_m) : "–"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground text-xs">Cílová zóna</dt>
              <dd>{plan.target_zone ?? "–"}</dd>
            </div>
          </dl>
          {plan.description && <p className="text-sm whitespace-pre-line">{plan.description}</p>}
          {plan.structure?.steps ? (
            <StructureView steps={plan.structure.steps} />
          ) : plan.structure?.text ? (
            <p className="text-muted-foreground text-sm">{plan.structure.text}</p>
          ) : null}
          {plan.linked_activity_ids?.length ? (
            <p className="text-sm">
              Odjeto:{" "}
              {plan.linked_activity_ids.map((id, i) => (
                <Link key={id} href={`${activityBase}${id}`} className="mr-2 underline">
                  {i === 0 ? "detail a porovnání s plánem" : `další (${i + 1})`}
                </Link>
              ))}
            </p>
          ) : null}
          <div className="flex justify-end">
            <Button variant="outline" onClick={() => ref.current?.close()}>
              Zavřít
            </Button>
          </div>
        </div>
      )}
    </dialog>
  );
}
