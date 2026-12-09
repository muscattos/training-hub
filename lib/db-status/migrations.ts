/**
 * Which SQL migrations are applied in the database. Migrations are pasted into the Supabase SQL Editor by
 * hand, so nothing records them. Each migration gets a probe: a `select … limit 0` on a table/columns it
 * creates. The probe changes nothing and is answered by PostgREST with a clear error code when the table
 * or column is missing, or when the role lacks the grant.
 *
 * Every file in supabase/migrations must have an entry here (checked by migrations.test.ts).
 */

export type Probe = {
  table: string;
  /** Columns to select; "*" checks only that the table exists and is readable. */
  columns: string;
  /** Use the server's secret key (service_role) instead of the signed-in user. */
  admin?: boolean;
};

export type MigrationCheck = { file: string; label: string; probe: Probe };

export const MIGRATION_CHECKS: MigrationCheck[] = [
  { file: "20261130000000_init.sql", label: "Základ (aktivity, plán, nastavení)", probe: { table: "activities", columns: "id" } },
  { file: "20261130010000_grant_authenticated.sql", label: "Práva pro přihlášené", probe: { table: "sync_log", columns: "id" } },
  { file: "20261130020000_activity_type_and_rucking.sql", label: "Typ aktivity a rucking", probe: { table: "activities", columns: "activity_type,load_kg,terrain" } },
  { file: "20261130030000_grant_service_role.sql", label: "Práva pro server (Garmin sync)", probe: { table: "activities", columns: "id", admin: true } },
  { file: "20261201000000_activity_comments.sql", label: "Komentáře trenéra", probe: { table: "activity_comments", columns: "id" } },
  { file: "20261201010000_daily_checkins.sql", label: "Ranní check-in", probe: { table: "daily_checkins", columns: "*" } },
  { file: "20261201020000_daily_health_garmin.sql", label: "Spánek a HRV z Garminu", probe: { table: "daily_health", columns: "sleep_score,hrv_status" } },
  { file: "20261202000000_programs.sql", label: "Programy", probe: { table: "program_sessions", columns: "*" } },
  { file: "20261203000000_exercises.sql", label: "Knihovna cviků", probe: { table: "exercises", columns: "id" } },
  { file: "20261203010000_session_templates.sql", label: "Jednotky", probe: { table: "session_templates", columns: "id" } },
  { file: "20261203020000_session_runs.sql", label: "Odcvičení jednotek", probe: { table: "planned_workouts", columns: "session_items" } },
  { file: "20261204000000_multi_user.sql", label: "Účty pro kamarády", probe: { table: "invites", columns: "code" } },
  { file: "20261204010000_garmin_connections.sql", label: "Garmin pro každého", probe: { table: "garmin_connections", columns: "user_id" } },
  { file: "20261204020000_test_result_sides.sql", label: "Testy levá/pravá", probe: { table: "test_results", columns: "side" } },
  { file: "20261207000000_share_link_plan_edit.sql", label: "Trenér plánuje přes odkaz", probe: { table: "share_links", columns: "can_edit_plan" } },
  { file: "20261209000000_work_calendars.sql", label: "Směny z pracovního kalendáře", probe: { table: "work_calendars", columns: "user_id" } },
];

export type ProbeStatus = "ok" | "missing" | "no_grant" | "unknown";

/** Turn a PostgREST/Postgres error into a status. */
export function probeStatus(error: { code?: string; message?: string } | null): ProbeStatus {
  if (!error) return "ok";
  const code = error.code ?? "";
  const msg = error.message ?? "";
  // 42P01 undefined_table, 42703 undefined_column, PGRST204/205 = column/table not in the schema cache
  if (["42P01", "42703", "PGRST204", "PGRST205"].includes(code) || /does not exist|could not find/i.test(msg)) return "missing";
  if (code === "42501" || /permission denied/i.test(msg)) return "no_grant";
  return "unknown";
}

export const STATUS_TEXT: Record<ProbeStatus, string> = {
  ok: "spuštěno",
  missing: "chybí – spusť SQL",
  no_grant: "chybí práva – spusť SQL",
  unknown: "nejde ověřit",
};
