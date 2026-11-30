/**
 * Privacy zone for the shared view: hide every GPS point within `radiusM` of the
 * route's first or last point, so the map never shows where a run starts or ends
 * (usually home). Points stay in place as null, so chart indexes still line up.
 */

const EARTH_RADIUS_M = 6_371_000;

/** Great-circle distance in metres (haversine). */
export function distanceM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

type Coord = number | null | undefined;

export function applyPrivacyZone(
  lat: Coord[],
  lon: Coord[],
  radiusM: number,
): { lat: (number | null)[]; lon: (number | null)[] } {
  const n = Math.min(lat.length, lon.length);
  const valid = (i: number) => lat[i] != null && lon[i] != null;
  let first = -1;
  let last = -1;
  for (let i = 0; i < n; i++) {
    if (valid(i)) {
      if (first < 0) first = i;
      last = i;
    }
  }
  const outLat: (number | null)[] = new Array(n).fill(null);
  const outLon: (number | null)[] = new Array(n).fill(null);
  if (first < 0) return { lat: outLat, lon: outLon };
  const anchors = [
    [lat[first]!, lon[first]!],
    [lat[last]!, lon[last]!],
  ];
  for (let i = 0; i < n; i++) {
    if (!valid(i)) continue;
    const la = lat[i]!;
    const lo = lon[i]!;
    const hidden = radiusM > 0 && anchors.some(([a, b]) => distanceM(la, lo, a, b) < radiusM);
    if (!hidden) {
      outLat[i] = la;
      outLon[i] = lo;
    }
  }
  return { lat: outLat, lon: outLon };
}
