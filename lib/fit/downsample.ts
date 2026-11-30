import type { StreamKey, Streams } from "./types";

/** Keys sampled at a representative point instead of averaged (averaging coordinates bends the track). */
const POINT_KEYS = new Set<StreamKey>(["lat", "lon", "dist"]);

/**
 * Reduce a stream set to at most `maxPoints` samples by averaging fixed-size buckets.
 * Used for the fast first render; full resolution is loaded on zoom.
 */
export function downsampleStreams(streams: Streams, maxPoints = 2000): Streams {
  const n = streams.t.length;
  if (n <= maxPoints) return streams;

  const bucket = Math.ceil(n / maxPoints);
  const keys = (Object.keys(streams) as (keyof Streams)[]).filter((k): k is StreamKey => k !== "t");
  const out: Streams = { t: [] };
  for (const k of keys) out[k] = [];

  for (let start = 0; start < n; start += bucket) {
    const end = Math.min(start + bucket, n);
    out.t.push(streams.t[start]);
    for (const k of keys) {
      const src = streams[k]!;
      if (POINT_KEYS.has(k)) {
        // last non-null sample in the bucket
        let v: number | null = null;
        for (let i = end - 1; i >= start && v === null; i--) v = src[i];
        out[k]!.push(v);
      } else {
        let sum = 0;
        let count = 0;
        for (let i = start; i < end; i++) {
          const v = src[i];
          if (v !== null) {
            sum += v;
            count++;
          }
        }
        out[k]!.push(count ? Math.round((sum / count) * 1000) / 1000 : null);
      }
    }
  }
  return out;
}
