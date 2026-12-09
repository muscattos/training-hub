import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { MIGRATION_CHECKS, probeStatus, type MigrationCheck, type ProbeStatus } from "./migrations";

export type MigrationState = MigrationCheck & { status: ProbeStatus };

/** Probe every migration (read-only `limit 0` selects, in parallel). Owner only: the caller checks. */
export async function loadMigrationStates(supabase: SupabaseClient): Promise<MigrationState[]> {
  let admin: SupabaseClient | null = null;
  try {
    admin = createAdminClient();
  } catch {
    admin = null; // no secret key (preview deployment): admin probes report "unknown"
  }
  return Promise.all(
    MIGRATION_CHECKS.map(async (check) => {
      const client = check.probe.admin ? admin : supabase;
      if (!client) return { ...check, status: "unknown" as const };
      try {
        const { error } = await client.from(check.probe.table).select(check.probe.columns).limit(0);
        if (error && probeStatus(error) === "unknown") console.error(`db-status ${check.file}:`, error.code, error.message);
        return { ...check, status: probeStatus(error) };
      } catch {
        return { ...check, status: "unknown" as const };
      }
    }),
  );
}
