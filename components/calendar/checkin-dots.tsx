"use client";

import { useCallback, useRef } from "react";
import type { DayHeaderMountArg, EventApi, EventMountArg } from "@fullcalendar/core";
import type { CalendarEvent } from "@/lib/calendar/events";

type Dot = { score: number; level: string; tooltip: string };

const dayKey = (d: Date) => d.toLocaleDateString("sv-SE");

/**
 * Readiness dots for FullCalendar. Month/week grid: the check-in arrives as a
 * background event styled into a dot (CSS .th-checkin). List view does not draw
 * background events, so the dot is added to the list day header instead.
 *
 * Deliberately no React state: re-rendering the calendar would re-create its
 * options and refetch the feed. Dots live in a ref and are patched into the DOM.
 * `onOpen` makes the dot clickable (owner: opens the check-in of that day).
 */
export function useCheckinDots(onOpen?: (date: string) => void) {
  const dots = useRef<Map<string, Dot>>(new Map());
  const root = useRef<HTMLDivElement>(null);

  const paintHeader = useCallback(
    (row: HTMLElement) => {
      const date = row.dataset.date;
      const cushion = row.querySelector(".fc-list-day-cushion");
      if (!date || !cushion) return;
      cushion.querySelector(".th-list-dot")?.remove();
      const dot = dots.current.get(date);
      if (!dot) return;
      const el = document.createElement("span");
      el.className = `th-list-dot th-checkin-${dot.level}`;
      el.title = dot.tooltip;
      el.innerHTML = '<span class="th-list-dot-mark"></span>';
      el.append(String(dot.score));
      if (onOpen) {
        el.style.cursor = "pointer";
        el.addEventListener("click", () => onOpen(date));
      }
      cushion.querySelector(".fc-list-day-text")?.after(el);
    },
    [onOpen],
  );

  const eventsSet = useCallback(
    (events: EventApi[]) => {
      const next = new Map<string, Dot>();
      for (const e of events) {
        const p = e.extendedProps as CalendarEvent["extendedProps"];
        if (p.kind === "checkin" && e.start) next.set(dayKey(e.start), { score: p.score, level: p.level, tooltip: p.tooltip });
      }
      dots.current = next;
      root.current?.querySelectorAll<HTMLElement>(".fc-list-day").forEach(paintHeader);
    },
    [paintHeader],
  );

  const eventDidMount = useCallback(
    (info: EventMountArg) => {
      const p = info.event.extendedProps as CalendarEvent["extendedProps"];
      if (p.kind !== "checkin") return;
      const title = info.el.querySelector<HTMLElement>(".fc-event-title") ?? info.el;
      title.title = p.tooltip;
      if (onOpen && info.event.start) {
        const date = dayKey(info.event.start);
        title.style.pointerEvents = "auto";
        title.style.cursor = "pointer";
        title.addEventListener("click", (ev) => {
          ev.stopPropagation();
          onOpen(date);
        });
      }
    },
    [onOpen],
  );

  const dayHeaderDidMount = useCallback(
    (arg: DayHeaderMountArg) => {
      if (arg.view.type.startsWith("list")) paintHeader(arg.el as HTMLElement);
    },
    [paintHeader],
  );

  return { root, eventsSet, eventDidMount, dayHeaderDidMount };
}
