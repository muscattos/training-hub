-- Morning check-in: one row per day with how the athlete feels.
--
-- * Subjective items are 1–5 as the athlete answers them (not normalised):
--   sleep_quality, mood, motivation: 5 = best; fatigue, soreness, stress: 5 = worst.
-- * pains: [{ region, tissue, intensity, note? }] from the body map
--   (region = key from lib/checkin/body.ts, tissue = muscle|tendon|joint|bone, intensity 1–10).
-- * The readiness score is NOT stored. It is computed when shown (lib/checkin/score.ts),
--   so a tweak of the formula applies to the whole history.
--
-- The owner reads and writes through RLS. Share pages read with the service role (no writes).

create table public.daily_checkins (
  date           date primary key,
  sleep_quality  smallint not null check (sleep_quality between 1 and 5),
  fatigue        smallint not null check (fatigue between 1 and 5),
  soreness       smallint not null check (soreness between 1 and 5),
  stress         smallint not null check (stress between 1 and 5),
  mood           smallint not null check (mood between 1 and 5),
  motivation     smallint not null check (motivation between 1 and 5),
  sleep_hours    numeric(4,2) check (sleep_hours between 0 and 24),
  resting_hr     smallint check (resting_hr between 25 and 200),
  weight_kg      numeric(5,2) check (weight_kg between 25 and 300),
  pains          jsonb not null default '[]'::jsonb check (jsonb_typeof(pains) = 'array'),
  note           text check (char_length(note) <= 1000),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create trigger daily_checkins_updated_at
  before update on public.daily_checkins
  for each row execute function public.set_updated_at();

alter table public.daily_checkins enable row level security;

create policy "owner full access" on public.daily_checkins
  for all to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));

revoke all on public.daily_checkins from anon;
grant select, insert, update, delete on public.daily_checkins to authenticated;
-- Share pages run on the server with the service role and only read.
grant select on public.daily_checkins to service_role;
