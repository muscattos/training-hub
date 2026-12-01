-- Health data from the watch (Garmin Personal API), one row per calendar day.
-- The table already exists from the init migration (date, resting_hr, hrv_ms, sleep_s,
-- body_battery, stress) with RLS and grants for authenticated and service_role.
-- This adds the remaining fields we read. Field names in the API were verified
-- on a real response (Settings → "Načíst zdravotní data", 2026-12-01).

alter table public.daily_health
  add column if not exists sleep_score        smallint,      -- sleepScores.overall.value (0–100)
  add column if not exists sleep_deep_s       int,
  add column if not exists sleep_light_s      int,
  add column if not exists sleep_rem_s        int,
  add column if not exists sleep_awake_s      int,
  add column if not exists sleep_start        timestamptz,
  add column if not exists sleep_end          timestamptz,
  add column if not exists hrv_weekly_ms      real,          -- hrvSummary.weeklyAvg
  add column if not exists hrv_status         text,          -- e.g. BALANCED / UNBALANCED / LOW
  add column if not exists body_battery_charged smallint,    -- bodyBattery.chargedValue (overnight charge)
  add column if not exists respiration_avg    real,
  add column if not exists weight_kg          real,
  add column if not exists updated_at         timestamptz not null default now();

comment on column public.daily_health.resting_hr is 'heartRate.restingValue of the daily summary (bpm)';
comment on column public.daily_health.hrv_ms is 'hrvSummary.lastNightAvg (ms)';
comment on column public.daily_health.sleep_s is 'sleepTimeSeconds of the night that ended this day';
comment on column public.daily_health.body_battery is 'bodyBattery.maxValue of the day (≈ value at wake-up)';
comment on column public.daily_health.stress is 'stress.avgLevel of the daily summary (0–100)';

drop trigger if exists daily_health_updated_at on public.daily_health;
create trigger daily_health_updated_at
  before update on public.daily_health
  for each row execute function public.set_updated_at();
