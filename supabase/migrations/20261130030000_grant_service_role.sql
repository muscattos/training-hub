-- The scheduled Garmin sync (/api/cron/garmin-sync) runs without a user session and
-- uses the secret key (role "service_role"). Like "authenticated", this project does not
-- grant table privileges to the API roles by default, so grant them explicitly.
-- service_role bypasses RLS; it is only used in server code behind CRON_SECRET.
grant select, insert, update, delete on
  public.app_owner, public.athlete_settings, public.planned_workouts, public.activities,
  public.laps, public.activity_metrics, public.daily_health, public.share_links, public.sync_log
to service_role;
