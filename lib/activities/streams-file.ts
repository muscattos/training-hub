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

// Each user has a folder named by their user id (Storage RLS allows only one's own folder).
// Files from before multi-user accounts sit in the bucket root; their path is stored on the activity row.
export const streamsPath = (userId: string, activityId: string) => `${userId}/${activityId}.json.gz`;
export const fitPath = (userId: string, activityId: string) => `${userId}/${activityId}.fit`;
