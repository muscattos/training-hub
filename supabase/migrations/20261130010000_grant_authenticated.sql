-- New Supabase projects no longer grant table privileges to the API roles by
-- default. RLS policies only filter rows; the role still needs the privilege.
-- The signed-in owner (role "authenticated") gets CRUD, RLS limits it to the owner.
-- "anon" stays without any privileges (see init migration).
grant select, insert, update, delete on
  public.app_owner, public.athlete_settings, public.planned_workouts, public.activities,
  public.laps, public.activity_metrics, public.daily_health, public.share_links, public.sync_log
to authenticated;
