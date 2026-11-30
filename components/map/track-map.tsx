"use client";

import { useEffect, useMemo, useRef } from "react";
import type { CircleMarker, Map as LeafletMap } from "leaflet";
import "leaflet/dist/leaflet.css";

/** `breakBefore`: do not connect to the previous point (e.g. a gap left by the privacy zone). */
export type TrackPoint = { idx: number; lat: number; lon: number; hr: number | null; breakBefore?: boolean };

/** Blue (easy) → red (hard), relative to this activity's heart-rate range. Zone colours come in Phase 2. */
const HR_COLORS = ["#2563eb", "#0891b2", "#16a34a", "#ca8a04", "#ea580c", "#dc2626"];

function colorFor(hr: number | null, min: number, max: number): string {
  if (hr === null || max <= min) return "#6b7280";
  const r = Math.min(0.9999, Math.max(0, (hr - min) / (max - min)));
  return HR_COLORS[Math.floor(r * HR_COLORS.length)];
}

/** Route on OpenStreetMap, coloured by heart rate, with a marker that follows the chart cursor. */
export function TrackMap({ points, hoverIdx }: { points: TrackPoint[]; hoverIdx: number | null }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const marker = useRef<CircleMarker | null>(null);

  // stream index → nearest track point at or before it
  const pointAt = useMemo(() => {
    const last = points.at(-1)?.idx ?? 0;
    const lookup: (TrackPoint | undefined)[] = new Array(last + 1);
    let p = 0;
    for (let i = 0; i <= last; i++) {
      while (p + 1 < points.length && points[p + 1].idx <= i) p++;
      lookup[i] = points[p];
    }
    return lookup;
  }, [points]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = await import("leaflet");
      if (cancelled || !el.current || points.length === 0) return;
      const m = L.map(el.current, { scrollWheelZoom: false });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(m);

      const hrs = points.map((p) => p.hr).filter((v): v is number => v !== null);
      const min = hrs.length ? Math.min(...hrs) : 0;
      const max = hrs.length ? Math.max(...hrs) : 0;

      // consecutive points with the same colour share one polyline
      let current: [number, number][] = [];
      let currentColor = colorFor(points[0].hr, min, max);
      const flush = () => {
        if (current.length > 1) L.polyline(current, { color: currentColor, weight: 4, opacity: 0.9 }).addTo(m);
      };
      for (const p of points) {
        const c = colorFor(p.hr, min, max);
        if (p.breakBefore) {
          flush();
          current = [];
          currentColor = c;
        }
        current.push([p.lat, p.lon]);
        if (c !== currentColor) {
          flush();
          current = [[p.lat, p.lon]];
          currentColor = c;
        }
      }
      flush();

      const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lon] as [number, number]));
      m.fitBounds(bounds, { padding: [16, 16] });
      marker.current = L.circleMarker([points[0].lat, points[0].lon], {
        radius: 6,
        color: "#111827",
        fillColor: "#ffffff",
        weight: 2,
        opacity: 0,
        fillOpacity: 0,
      }).addTo(m);
      map.current = m;
    })();
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
  }, [points]);

  useEffect(() => {
    const mk = marker.current;
    if (!mk) return;
    const p = hoverIdx === null ? undefined : pointAt[Math.min(hoverIdx, pointAt.length - 1)];
    if (!p) {
      mk.setStyle({ opacity: 0, fillOpacity: 0 });
      return;
    }
    mk.setLatLng([p.lat, p.lon]);
    mk.setStyle({ opacity: 1, fillOpacity: 1 });
  }, [hoverIdx, pointAt]);

  return <div ref={el} className="h-72 w-full overflow-hidden rounded-lg border sm:h-96" />;
}
