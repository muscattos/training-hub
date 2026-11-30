-- Manual activity type and rucking details (approved by Jakub 2026-11-30).
-- activity_type overrides the sport from the watch in the UI (e.g. "rucking", "karate").
-- load_kg / body_mass_kg / terrain feed derived rucking metrics (kg×km, % body mass,
-- Pandolf energy estimate). extra holds free-form properties (pack, poles, shoes…).
alter table public.activities
  add column activity_type text,
  add column load_kg       real check (load_kg >= 0 and load_kg <= 150),
  add column body_mass_kg  real check (body_mass_kg >= 30 and body_mass_kg <= 250),
  add column terrain       text check (terrain in ('asphalt', 'dirt_road', 'light_brush', 'heavy_brush', 'swamp', 'sand')),
  add column extra         jsonb not null default '{}'::jsonb;

create index activities_activity_type_idx on public.activities (activity_type);
