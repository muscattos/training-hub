-- Accounts for more people (roadmap Phase 10) + indexes.
--
-- Until now every table belonged to one owner (public.is_owner()). After this migration:
--   * Every row has user_id. Each signed-in user reads and writes only their own rows (RLS user_id = auth.uid()).
--   * Existing rows are assigned to the owner (public.app_owner), so nothing changes for Jakub.
--   * Top-level tables fill user_id from the session (default auth.uid()).
--     Child tables (laps, set logs, program parts…) copy it from their parent row in a trigger,
--     so a child can never belong to someone else than its parent.
--   * Keys that were unique per day become unique per user and day (daily_health, daily_checkins,
--     athlete_settings), the Garmin activity id becomes unique per user.
--   * Storage: new files go to a folder named by the user id (<user id>/<activity id>.fit).
--     Old files in the bucket root stay readable for the owner only.
--   * public.invites: invite codes the owner creates. Sign-up checks a code on the server;
--     public sign-ups in Supabase stay switched off.
--   * Garmin sync stays owner-only (checked in the app; the API key belongs to the owner).
--
-- Backup: before changing anything, the affected tables are copied to schema backup_20261204
-- (not reachable through the API). When everything works, it can be dropped:
--   drop schema backup_20261204 cascade;
--
-- Runs in one transaction: if any statement fails, nothing changes. Safe to run twice.
-- The editor warns about "destructive operations": that refers to the "drop policy / drop constraint"
-- lines, which replace owner-only rules with per-user ones. No data is deleted.

begin;

-- 0. Backup ---------------------------------------------------------------------
create schema if not exists backup_20261204;
revoke all on schema backup_20261204 from public, anon, authenticated;

do $$
declare
  t text;
begin
  foreach t in array array[
    'athlete_settings', 'planned_workouts', 'activities', 'laps', 'activity_metrics', 'activity_comments',
    'daily_health', 'daily_checkins', 'share_links', 'sync_log',
    'programs', 'program_versions', 'workout_logs', 'set_logs', 'test_results', 'gate_status'
  ] loop
    -- only the first run copies (a second run must not overwrite the backup with migrated data)
    if to_regclass(format('backup_20261204.%I', t)) is null then
      execute format('create table backup_20261204.%I as table public.%I', t, t);
    end if;
  end loop;
end;
$$;

-- 1. Helpers --------------------------------------------------------------------

-- The owner's user id (for backfilling existing rows).
create or replace function public.owner_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select user_id from public.app_owner limit 1;
$$;
revoke all on function public.owner_id() from public, anon, authenticated;

-- Child rows take user_id from their parent. RLS still applies to the lookup, so a child
-- can't be attached to a parent the user can't see (user_id stays null and the insert fails).
create or replace function public.user_from_activity()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.user_id := (select a.user_id from public.activities a where a.id = new.activity_id);
  return new;
end;
$$;

create or replace function public.user_from_workout_log()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.user_id := (select w.user_id from public.workout_logs w where w.id = new.workout_log_id);
  return new;
end;
$$;

create or replace function public.user_from_program()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.user_id := (select p.user_id from public.programs p where p.id = new.program_id);
  return new;
end;
$$;

create or replace function public.user_from_program_version()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.user_id := (select v.user_id from public.program_versions v where v.id = new.version_id);
  return new;
end;
$$;

-- 2. user_id on every table -----------------------------------------------------
do $$
declare
  t text;
  owner uuid := public.owner_id();
  -- tables whose rows the app creates directly: user_id comes from the session
  top text[] := array[
    'athlete_settings', 'planned_workouts', 'activities', 'daily_health', 'daily_checkins',
    'share_links', 'sync_log', 'programs', 'workout_logs', 'test_results', 'gate_status'
  ];
  -- child table -> trigger function that copies user_id from the parent
  child text[][] := array[
    array['laps', 'user_from_activity', 'activity_id'],
    array['activity_metrics', 'user_from_activity', 'activity_id'],
    array['activity_comments', 'user_from_activity', 'activity_id'],
    array['set_logs', 'user_from_workout_log', 'workout_log_id'],
    array['program_versions', 'user_from_program', 'program_id'],
    array['program_phases', 'user_from_program_version', 'version_id'],
    array['program_weeks', 'user_from_program_version', 'version_id'],
    array['program_sessions', 'user_from_program_version', 'version_id'],
    array['program_session_items', 'user_from_program_version', 'version_id'],
    array['program_exercises', 'user_from_program_version', 'version_id'],
    array['program_exercise_alternatives', 'user_from_program_version', 'version_id'],
    array['program_tests', 'user_from_program_version', 'version_id'],
    array['program_gates', 'user_from_program_version', 'version_id'],
    array['program_sources', 'user_from_program_version', 'version_id']
  ];
  all_tables text[];
  i int;
begin
  if owner is null then
    raise exception 'public.app_owner is empty. The owner must exist before this migration.';
  end if;

  all_tables := top;
  for i in 1 .. array_length(child, 1) loop
    all_tables := all_tables || child[i][1];
  end loop;

  -- column, backfill, not null, policy
  foreach t in array all_tables loop
    execute format('alter table public.%I add column if not exists user_id uuid references auth.users (id) on delete cascade', t);
    execute format('update public.%I set user_id = $1 where user_id is null', t) using owner;
    execute format('alter table public.%I alter column user_id set not null', t);
    execute format('drop policy if exists "owner full access" on public.%I', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format(
      'create policy "own rows" on public.%I for all to authenticated '
      'using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;

  -- top-level tables: user_id defaults to the signed-in user
  foreach t in array top loop
    execute format('alter table public.%I alter column user_id set default auth.uid()', t);
  end loop;

  -- child tables: user_id copied from the parent on insert (and when the parent link changes)
  for i in 1 .. array_length(child, 1) loop
    execute format('drop trigger if exists set_user_id on public.%I', child[i][1]);
    execute format(
      'create trigger set_user_id before insert or update of %I on public.%I '
      'for each row execute function public.%I()', child[i][3], child[i][1], child[i][2]);
  end loop;
end;
$$;

-- 3. Keys that were unique for the single owner ---------------------------------
alter table public.daily_health drop constraint if exists daily_health_pkey;
alter table public.daily_health add constraint daily_health_pkey primary key (user_id, date);

alter table public.daily_checkins drop constraint if exists daily_checkins_pkey;
alter table public.daily_checkins add constraint daily_checkins_pkey primary key (user_id, date);

alter table public.athlete_settings drop constraint if exists athlete_settings_valid_from_key;
alter table public.athlete_settings drop constraint if exists athlete_settings_user_valid_from_key;
alter table public.athlete_settings add constraint athlete_settings_user_valid_from_key unique (user_id, valid_from);

alter table public.activities drop constraint if exists activities_garmin_activity_id_key;
create unique index if not exists activities_user_garmin_idx on public.activities (user_id, garmin_activity_id);

-- 4. Indexes: the app always filters by user (RLS), so lists start with user_id --
drop index if exists public.activities_start_time_idx;
create index if not exists activities_user_start_idx on public.activities (user_id, start_time desc);
drop index if exists public.activities_activity_type_idx;
create index if not exists activities_user_type_idx on public.activities (user_id, activity_type);

drop index if exists public.planned_workouts_date_idx;
create index if not exists planned_workouts_user_date_idx on public.planned_workouts (user_id, date);

drop index if exists public.workout_logs_date_idx;
create index if not exists workout_logs_user_date_idx on public.workout_logs (user_id, date desc);
create index if not exists workout_logs_activity_idx on public.workout_logs (activity_id);
create index if not exists workout_logs_template_idx on public.workout_logs (session_template_id);

-- "last time" of an exercise: newest sets of one user and exercise
drop index if exists public.set_logs_exercise_idx;
create index if not exists set_logs_user_exercise_idx on public.set_logs (user_id, exercise_id_actual, done_at desc);

drop index if exists public.sync_log_started_at_idx;
create index if not exists sync_log_user_started_idx on public.sync_log (user_id, started_at desc);

create index if not exists share_links_user_idx on public.share_links (user_id);
create index if not exists programs_user_idx on public.programs (user_id);
create index if not exists gate_status_user_idx on public.gate_status (user_id, program_id);
create index if not exists test_results_user_idx on public.test_results (user_id, program_id, test_id, date);
create index if not exists planned_workouts_template_idx on public.planned_workouts (session_template_id);
create index if not exists activity_comments_user_idx on public.activity_comments (user_id, created_at desc);

-- 5. Storage: one folder per user -------------------------------------------------
drop policy if exists "owner full access to training files" on storage.objects;
drop policy if exists "own training files" on storage.objects;
create policy "own training files" on storage.objects
  for all to authenticated
  using (
    bucket_id in ('fit', 'streams') and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      -- files from before this migration sit in the bucket root and belong to the owner
      or (position('/' in name) = 0 and (select public.is_owner()))
    )
  )
  with check (
    bucket_id in ('fit', 'streams') and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- The owner's name, shown on comments (it used to be hard-coded). Changeable in Profil.
update auth.users
   set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || '{"display_name": "Jakub"}'::jsonb
 where id = public.owner_id()
   and not coalesce(raw_user_meta_data, '{}'::jsonb) ? 'display_name';

-- 6. Invite codes ----------------------------------------------------------------
create table if not exists public.invites (
  code        text primary key check (code ~ '^[A-Z0-9]{8,32}$'),
  created_by  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  note        text check (char_length(note) <= 100),   -- who it is for, e.g. "Tomáš"
  max_uses    int not null default 1 check (max_uses between 1 and 50),
  uses        int not null default 0 check (uses >= 0),
  expires_at  timestamptz,
  created_at  timestamptz not null default now()
);

alter table public.invites enable row level security;
drop policy if exists "owner manages own invites" on public.invites;
create policy "owner manages own invites" on public.invites for all to authenticated
  using ((select public.is_owner()) and created_by = (select auth.uid()))
  with check ((select public.is_owner()) and created_by = (select auth.uid()));

revoke all on public.invites from anon;
grant select, insert, delete on public.invites to authenticated;
grant select on public.invites to service_role;

-- Sign-up runs on the server with the secret key: claim one use of a code atomically
-- (two people can't use a single-use code at the same time), give it back if creating the account fails.
create or replace function public.claim_invite(p_code text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with c as (
    update public.invites
       set uses = uses + 1
     where code = upper(btrim(p_code))
       and uses < max_uses
       and (expires_at is null or expires_at > now())
    returning 1
  )
  select exists (select 1 from c);
$$;

create or replace function public.release_invite(p_code text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.invites set uses = greatest(uses - 1, 0) where code = upper(btrim(p_code));
$$;

revoke all on function public.claim_invite(text) from public, anon, authenticated;
revoke all on function public.release_invite(text) from public, anon, authenticated;
grant execute on function public.claim_invite(text) to service_role;
grant execute on function public.release_invite(text) to service_role;

commit;
