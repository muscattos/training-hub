import type { GarminTimeInZone, ParsedSet, Streams } from "@/lib/fit/types";

/**
 * Content of `streams/<activityId>.json.gz` in Supabase Storage.
 * Full-resolution time series plus FIT details that have no table column.
 * The downsampled preview is computed on the server when a page is rendered,
 * so storage holds only one file per activity (free tier: 1 GB).
 */
export type StreamsFile = {
  version: 1;
  streams: Streams;
  sets: ParsedSet[];
  garminTimeInZone: GarminTimeInZone | null;
  devices: string[];
  profileName: string | null;
  isManual: boolean;
};

export const streamsPath = (activityId: string) => `${activityId}.json.gz`;
export const fitPath = (activityId: string) => `${activityId}.fit`;
