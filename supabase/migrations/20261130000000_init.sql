-- Training Hub: initial schema (Phase 0)
-- Run once in Supabase -> SQL Editor. Everything runs in one transaction:
-- if any statement fails, nothing is created.
--
-- Security model:
--   * Single owner (Jakub). public.app_owner holds the owner's auth user id.
--   * Every table has RLS on; only the owner (public.is_owner()) can read or write.
--   * The read-only share view (/s/<token>) never reads Supabase as anon. It goes
--     through server-side route handlers using the service role key.

begin;

-- ---------------------------------------------------------------------------
-- Owner + helper functions
-- ---------------------------------------------------------------------------

create table public.app_owner (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- At most one owner row for now (a coach role comes in phase 6 as a separate table).
create unique index app_owner_single_row on public.app_owner ((true));

-- SECURITY DEFINER so the check can read app_owner regardless of the caller's RLS.
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.app_owner where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_owner() from public;
grant execute on function public.is_owner() to authenticated;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Athlete settings (heart-rate zones, versioned by date)
-- ---------------------------------------------------------------------------

create table public.athlete_settings (
  id                        uuid primary key default gen_random_uuid(),
  valid_from                date not null unique,
  hr_max                    int check (hr_max between 100 and 250),
  hr_rest                   int check (hr_rest between 25 and 120),
  lthr                      int check (lthr between 80 and 230),
  threshold_pace_s_per_km   int check (threshold_pace_s_per_km > 0),
  zone_model                text not null default 'hrmax'
                            check (zone_model in ('hrmax', 'hrr', 'lthr')),
  zones                     jsonb not null default '[]'::jsonb,  -- [{name:'Z1', min:.., max:..}, ...]
  created_at                timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Planned workouts (from the calendar UI or Excel import)
-- ---------------------------------------------------------------------------

create table public.planned_workouts (
  id                  uuid primary key default gen_random_uuid(),
  date                date not null,
  sport               text not null,
  title               text not null,
  description         text,
  planned_duration_s  int check (planned_duration_s >= 0),
  planned_distance_m  real check (planned_distance_m >= 0),
  target_zone         text,
  structure           jsonb,  -- [{type:'warmup'|'interval'|'recovery'|'cooldown'|'repeat', ...}]
  source              text not null default 'manual' check (source in ('manual', 'excel')),
  status              text not null default 'planned'
                      check (status in ('planned', 'done', 'partial', 'skipped')),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index planned_workouts_date_idx on public.planned_workouts (date);

create trigger planned_workouts_updated_at
  before update on public.planned_workouts
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Activities (one row per recorded workout; time series live in Storage)
-- ---------------------------------------------------------------------------

create table public.activities (
  id                    uuid primary key default gen_random_uuid(),
  source                text not null check (source in ('garmin_api', 'fit_upload')),
  garmin_activity_id    bigint unique,
  sport                 text not null,
  sub_sport             text,
  name                  text,
  start_time            timestamptz not null,
  timezone              text,
  elapsed_s             int check (elapsed_s >= 0),
  moving_s              int check (moving_s >= 0),
  distance_m            real check (distance_m >= 0),
  ascent_m              real,
  descent_m             real,
  avg_hr                int,
  max_hr                int,
  avg_speed             real,
  max_speed             real,
  avg_cadence           int,
  calories              int,
  te_aerobic            real,
  te_anaerobic          real,
  has_gps               boolean not null default false,
  has_running_dynamics  boolean not null default false,
  has_power             boolean not null default false,
  fit_path              text,  -- original FIT in Storage bucket "fit"
  streams_path          text,  -- gzipped columnar JSON in Storage bucket "streams"
  rpe                   int check (rpe between 1 and 10),
  feeling               text,
  notes                 text,
  tags                  text[] not null default '{}',
  planned_workout_id    uuid references public.planned_workouts (id) on delete set null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index activities_start_time_idx on public.activities (start_time desc);
create index activities_planned_workout_idx on public.activities (planned_workout_id);

create trigger activities_updated_at
  before update on public.activities
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Laps
-- ---------------------------------------------------------------------------

create table public.laps (
  id              uuid primary key default gen_random_uuid(),
  activity_id     uuid not null references public.activities (id) on delete cascade,
  idx             int not null,
  start_offset_s  int,
  elapsed_s       int,
  distance_m      real,
  avg_hr          int,
  max_hr          int,
  avg_speed       real,
  avg_cadence     int,
  ascent_m        real,
  avg_gct_ms      real,
  trigger         text,
  unique (activity_id, idx)
);

-- ---------------------------------------------------------------------------
-- Computed analytics per activity (recomputed when zones change)
-- ---------------------------------------------------------------------------

create table public.activity_metrics (
  activity_id         uuid primary key references public.activities (id) on delete cascade,
  time_in_zones       jsonb,
  trimp               real,
  hr_tss              real,
  decoupling_pct      real,
  efficiency_factor   real,
  cardiac_drift_pct   real,
  hr_recovery         jsonb,
  best_efforts        jsonb,
  settings_id         uuid references public.athlete_settings (id) on delete set null,
  computed_at         timestamptz not null default now()
);

create index activity_metrics_settings_idx on public.activity_metrics (settings_id);

-- ---------------------------------------------------------------------------
-- Daily health (phase 6)
-- ---------------------------------------------------------------------------

create table public.daily_health (
  date          date primary key,
  resting_hr    int,
  hrv_ms        real,
  sleep_s       int,
  body_battery  int,
  stress        int
);

-- ---------------------------------------------------------------------------
-- Share links (read-only view for the coach)
-- ---------------------------------------------------------------------------

create table public.share_links (
  token           text primary key check (length(token) >= 32),
  created_at      timestamptz not null default now(),
  revoked_at      timestamptz,
  privacy_zone_m  int not null default 300 check (privacy_zone_m between 0 and 5000)
);

-- ---------------------------------------------------------------------------
-- Garmin sync log
-- ---------------------------------------------------------------------------

create table public.sync_log (
  id              uuid primary key default gen_random_uuid(),
  started_at      timestamptz not null default now(),
  finished_at     timestamptz,
  status          text not null default 'running' check (status in ('running', 'ok', 'error')),
  new_activities  int not null default 0,
  error           text
);

create index sync_log_started_at_idx on public.sync_log (started_at desc);

-- ---------------------------------------------------------------------------
-- Row Level Security: owner-only on every table
-- ---------------------------------------------------------------------------

alter table public.app_owner         enable row level security;
alter table public.athlete_settings  enable row level security;
alter table public.planned_workouts  enable row level security;
alter table public.activities        enable row level security;
alter table public.laps              enable row level security;
alter table public.activity_metrics  enable row level security;
alter table public.daily_health      enable row level security;
alter table public.share_links       enable row level security;
alter table public.sync_log          enable row level security;

-- The owner can see that they are the owner, but nobody can change app_owner
-- through the API (only via SQL Editor).
create policy "owner reads own row" on public.app_owner
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "owner full access" on public.athlete_settings
  for all to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));
create policy "owner full access" on public.planned_workouts
  for all to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));
create policy "owner full access" on public.activities
  for all to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));
create policy "owner full access" on public.laps
  for all to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));
create policy "owner full access" on public.activity_metrics
  for all to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));
create policy "owner full access" on public.daily_health
  for all to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));
create policy "owner full access" on public.share_links
  for all to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));
create policy "owner full access" on public.sync_log
  for all to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));

-- Defense in depth: anonymous visitors get no table privileges at all.
revoke all on
  public.app_owner, public.athlete_settings, public.planned_workouts, public.activities,
  public.laps, public.activity_metrics, public.daily_health, public.share_links, public.sync_log
from anon;

-- ---------------------------------------------------------------------------
-- Storage: private buckets for original FIT files and time-series streams
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit)
values
  ('fit', 'fit', false, 20971520),        -- 20 MB
  ('streams', 'streams', false, 20971520)
on conflict (id) do nothing;

create policy "owner full access to training files" on storage.objects
  for all to authenticated
  using (bucket_id in ('fit', 'streams') and (select public.is_owner()))
  with check (bucket_id in ('fit', 'streams') and (select public.is_owner()));

-- ---------------------------------------------------------------------------
-- Register the owner: the first (and only) user created in Authentication -> Users.
-- Sign-ups are disabled, so this is Jakub. Fails loudly if no user exists yet.
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (select 1 from auth.users) then
    raise exception 'No user in Authentication -> Users. Create your user first, then run this migration again.';
  end if;
  if (select count(*) from auth.users) > 1 then
    raise exception 'More than one user exists. Insert the owner manually: insert into public.app_owner (user_id) select id from auth.users where email = ''you@example.com'';';
  end if;
  insert into public.app_owner (user_id) select id from auth.users;
end;
$$;

commit;
