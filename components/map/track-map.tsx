"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CircleMarker, LayerGroup, Map as LeafletMap } from "leaflet";
import "leaflet/dist/leaflet.css";
import { zoneIndex } from "@/lib/activities/selection";
import { ZONE_COLORS } from "@/components/activity/zone-bars";

/** `breakBefore`: do not connect to the previous point (e.g. a gap left by the privacy zone). */
export type TrackPoint = { idx: number; lat: number; lon: number; hr: number | null; breakBefore?: boolean };

/** Fallback without zones: blue (easy) → red (hard), relative to this activity's heart-rate range. */
const HR_COLORS = ["#2563eb", "#0891b2", "#16a34a", "#ca8a04", "#ea580c", "#dc2626"];
const NO_HR = "#6b7280";
const SELECTION = "#d4ff3a";

function makeColorFor(points: TrackPoint[], zoneBounds: number[] | null) {
  if (zoneBounds?.length) {
    return (hr: number | null) => (hr === null ? NO_HR : ZONE_COLORS[zoneIndex(hr, zoneBounds)]);
  }
  const hrs = points.map((p) => p.hr).filter((v): v is number => v !== null);
  const min = hrs.length ? Math.min(...hrs) : 0;
  const max = hrs.length ? Math.max(...hrs) : 0;
  return (hr: number | null) => {
    if (hr === null || max <= min) return NO_HR;
    const r = Math.min(0.9999, Math.max(0, (hr - min) / (max - min)));
    return HR_COLORS[Math.floor(r * HR_COLORS.length)];
  };
}

/** Split points into runs that are drawn as one line (break at privacy gaps). */
function segments(points: TrackPoint[]): [number, number][][] {
  const out: [number, number][][] = [];
  let cur: [number, number][] = [];
  for (const p of points) {
    if (p.breakBefore && cur.length) {
      out.push(cur);
      cur = [];
    }
    cur.push([p.lat, p.lon]);
  }
  if (cur.length) out.push(cur);
  return out;
}

/**
 * Route on OpenStreetMap coloured by heart-rate zone. A marker follows the chart cursor,
 * the selected stretch is highlighted and zoomed to, and a click on the route picks that moment.
 */
export function TrackMap({
  points,
  hoverIdx,
  zoneBounds,
  rangeIdx,
  onPick,
}: {
  points: TrackPoint[];
  hoverIdx: number | null;
  zoneBounds: number[] | null;
  rangeIdx: [number, number] | null;
  onPick?: (idx: number) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<LeafletMap | null>(null);
  const marker = useRef<CircleMarker | null>(null);
  const selection = useRef<LayerGroup | null>(null);
  const onPickRef = useRef(onPick);
  useEffect(() => {
    onPickRef.current = onPick;
  }, [onPick]);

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
    let created: LeafletMap | null = null;
    (async () => {
      const L = await import("leaflet");
      if (cancelled || !el.current || points.length === 0) return;
      const m = L.map(el.current, { scrollWheelZoom: false });
      created = m;
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(m);

      const colorFor = makeColorFor(points, zoneBounds);
      // consecutive points with the same colour share one polyline
      let current: [number, number][] = [];
      let currentColor = colorFor(points[0].hr);
      const flush = () => {
        if (current.length > 1) L.polyline(current, { color: currentColor, weight: 4, opacity: 0.95 }).addTo(m);
      };
      for (const p of points) {
        const c = colorFor(p.hr);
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

      selection.current = L.layerGroup().addTo(m);
      m.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lon] as [number, number])), { padding: [16, 16] });
      marker.current = L.circleMarker([points[0].lat, points[0].lon], {
        radius: 7,
        color: "#111827",
        fillColor: "#ffffff",
        weight: 3,
        opacity: 0,
        fillOpacity: 0,
        interactive: false,
      }).addTo(m);

      // click near the route → that moment in the charts
      m.on("click", (e) => {
        const click = m.latLngToContainerPoint(e.latlng);
        let best: TrackPoint | null = null;
        let bestD = Infinity;
        for (const p of points) {
          const d = click.distanceTo(m.latLngToContainerPoint([p.lat, p.lon]));
          if (d < bestD) {
            bestD = d;
            best = p;
          }
        }
        if (best && bestD <= 24) onPickRef.current?.(best.idx);
      });
      // scroll zoom only after the user clicks into the map, so the page still scrolls
      m.on("focus", () => m.scrollWheelZoom.enable());
      m.on("blur", () => m.scrollWheelZoom.disable());
      setMap(m);
    })();
    return () => {
      cancelled = true;
      created?.remove();
      setMap(null);
      marker.current = null;
      selection.current = null;
    };
  }, [points, zoneBounds]);

  // highlight and zoom to the selected stretch
  const hadRange = useRef(false);
  useEffect(() => {
    const group = selection.current;
    if (!map || !group) return;
    // nothing selected before or now: keep the user's own pan/zoom
    if (!rangeIdx && !hadRange.current) return;
    hadRange.current = Boolean(rangeIdx);
    let cancelled = false;
    (async () => {
      const L = await import("leaflet");
      if (cancelled) return;
      group.clearLayers();
      const inRange = rangeIdx ? points.filter((p) => p.idx >= rangeIdx[0] && p.idx <= rangeIdx[1]) : [];
      if (rangeIdx && inRange.length > 1) {
        for (const seg of segments(inRange)) {
          if (seg.length < 2) continue;
          L.polyline(seg, { color: "#000000", weight: 10, opacity: 0.35, interactive: false }).addTo(group);
          L.polyline(seg, { color: SELECTION, weight: 5, opacity: 1, interactive: false }).addTo(group);
        }
        map.flyToBounds(L.latLngBounds(inRange.map((p) => [p.lat, p.lon] as [number, number])), {
          padding: [32, 32],
          duration: 0.6,
          maxZoom: 17,
        });
      } else {
        map.flyToBounds(L.latLngBounds(points.map((p) => [p.lat, p.lon] as [number, number])), { padding: [16, 16], duration: 0.6 });
      }
      marker.current?.bringToFront();
    })();
    return () => {
      cancelled = true;
    };
  }, [map, rangeIdx, points]);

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
  }, [hoverIdx, pointAt, map]);

  return (
    <div className="flex flex-col gap-2">
      <div ref={el} className="h-72 w-full cursor-crosshair overflow-hidden rounded-xl border sm:h-96" />
      {zoneBounds?.length ? (
        <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span>Trasa podle tepových zón:</span>
          {ZONE_COLORS.map((c, i) =>
            i === 0 && zoneBounds[0] === 0 ? null : (
              <span key={i} className="flex items-center gap-1">
                <span className="inline-block h-1.5 w-4 rounded-full" style={{ background: c }} />Z{i}
              </span>
            ),
          )}
        </div>
      ) : null}
    </div>
  );
}
