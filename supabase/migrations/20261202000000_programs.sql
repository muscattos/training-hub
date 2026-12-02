-- Programs module (docs/PROGRAMS.md, docs/PROGRAM-DATA-SCHEMA.md).
--
-- * One imported .xlsx = one row in program_versions. Older versions stay; programs.active_version_id
--   says which one the app shows. Every sheet has its own table keyed by (version_id, <sheet id>),
--   so the tables match the workbook 1:1 and a version is deleted with one cascade.
-- * Logs (what was actually done) are NOT part of a version: workout_logs/set_logs, test_results and
--   gate_status survive a new import. They point at the plan by text ids (session_id, exercise_id…).
-- * planned_workouts gets a link to a program session, so program units show in the calendar and the
--   Garmin pairing keeps working as before.
--
-- The owner reads and writes through RLS. Share pages read with the service role (no writes).
-- Safe to run twice: everything is "if not exists" / "drop … if exists". Runs in one transaction.

begin;

-- ---------------------------------------------------------------------------
-- Program and its versions
-- ---------------------------------------------------------------------------

create table if not exists public.programs (
  id                 text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),  -- Meta.program_id
  title              text not null,
  active_version_id  uuid,  -- FK added below (circular with program_versions)
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create table if not exists public.program_versions (
  id              uuid primary key default gen_random_uuid(),
  program_id      text not null references public.programs (id) on delete cascade,
  version_no      int not null check (version_no >= 1),
  schema_version  int not null,
  title           text not null,
  start_date      date not null,
  target_date     date,
  version_note    text,
  file_name       text,
  imported_at     timestamptz not null default now(),
  unique (program_id, version_no)
);

alter table public.programs drop constraint if exists programs_active_version_fk;
alter table public.programs add constraint programs_active_version_fk
  foreign key (active_version_id) references public.program_versions (id) on delete set null;

-- ---------------------------------------------------------------------------
-- Sheets of one version (1:1 with the workbook)
-- ---------------------------------------------------------------------------

create table if not exists public.program_phases (
  version_id  uuid not null references public.program_versions (id) on delete cascade,
  phase_id    text not null,
  name        text not null,
  week_from   int not null,
  week_to     int not null,
  goal        text,
  notes       text,
  primary key (version_id, phase_id)
);

create table if not exists public.program_weeks (
  version_id  uuid not null references public.program_versions (id) on delete cascade,
  week_no     int not null,
  start_date  date not null,
  phase_id    text not null,
  type        text not null check (type in ('build', 'deload', 'test', 'taper')),
  focus       text,
  ruck_plan   text,
  notes       text,
  primary key (version_id, week_no)
);

create table if not exists public.program_sessions (
  version_id     uuid not null references public.program_versions (id) on delete cascade,
  session_id     text not null,
  week_no        int not null,
  day            text not null,
  date           date not null,
  kind           text not null check (kind in ('strength', 'mobility', 'mobility-micro', 'gpp', 'ruck', 'test')),
  title          text not null,
  duration_min   int,
  gate_required  text check (gate_required ~ '^G[0-3]$'),
  notes          text,
  primary key (version_id, session_id)
);
create index if not exists program_sessions_date_idx on public.program_sessions (version_id, date);

create table if not exists public.program_session_items (
  version_id   uuid not null,
  session_id   text not null,
  item_order   int not null,  -- column "order" in the sheet
  block        text not null,
  superset     text,
  exercise_id  text not null,
  sets         int not null check (sets >= 1),
  reps         text not null,
  load         text,
  tempo        text,
  rest_s       int check (rest_s >= 0),
  side         text,
  evidence     text,
  note         text,
  primary key (version_id, session_id, item_order),
  foreign key (version_id, session_id) references public.program_sessions (version_id, session_id) on delete cascade
);

create table if not exists public.program_exercises (
  version_id      uuid not null references public.program_versions (id) on delete cascade,
  exercise_id     text not null,
  name_cs         text not null,
  name_en         text,
  category        text not null,
  equipment       text,
  what            text,
  purpose         text,
  setup           text,
  execution       text,  -- steps separated by "|"
  cues            text,
  common_errors   text,
  knee_notes      text,
  regression_id   text,
  progression_id  text,
  video_url       text,
  sources         text,
  primary key (version_id, exercise_id)
);

create table if not exists public.program_exercise_alternatives (
  version_id       uuid not null,
  exercise_id      text not null,
  rank             int not null check (rank between 1 and 5),
  alt_exercise_id  text not null,
  equipment        text,
  when_text        text,  -- column "when" in the sheet ("when" is awkward as a column name)
  primary key (version_id, exercise_id, rank),
  foreign key (version_id, exercise_id) references public.program_exercises (version_id, exercise_id) on delete cascade,
  foreign key (version_id, alt_exercise_id) references public.program_exercises (version_id, exercise_id) on delete cascade
);

create table if not exists public.program_tests (
  version_id    uuid not null references public.program_versions (id) on delete cascade,
  test_id       text not null,
  name          text not null,
  protocol      text,
  unit          text,
  better        text not null check (better in ('higher', 'lower')),
  target_c1     numeric,
  target_c2     numeric,
  target_c3     numeric,
  target_c4     numeric,
  norm_spec_l1  numeric,
  norm_annual   numeric,
  primary key (version_id, test_id)
);

create table if not exists public.program_gates (
  version_id  uuid not null references public.program_versions (id) on delete cascade,
  gate_id     text not null check (gate_id ~ '^G[0-3]$'),
  unlocks     text,
  criteria    text,
  evidence    text,
  primary key (version_id, gate_id)
);

create table if not exists public.program_sources (
  version_id       uuid not null references public.program_versions (id) on delete cascade,
  source_id        text not null,
  citation         text,
  url              text,
  evidence_rating  text,
  primary key (version_id, source_id)
);

-- ---------------------------------------------------------------------------
-- Logs: what was actually done (independent of plan versions)
-- ---------------------------------------------------------------------------

create table if not exists public.workout_logs (
  id                  uuid primary key default gen_random_uuid(),
  program_id          text not null references public.programs (id) on delete cascade,
  version_id          uuid references public.program_versions (id) on delete set null,  -- plan it was done from
  session_id          text not null,
  date                date not null,
  started_at          timestamptz,
  finished_at         timestamptz,
  note                text check (char_length(note) <= 2000),
  planned_workout_id  uuid references public.planned_workouts (id) on delete set null,
  activity_id         uuid references public.activities (id) on delete set null,  -- Garmin recording, if paired
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index if not exists workout_logs_date_idx on public.workout_logs (date desc);
create index if not exists workout_logs_session_idx on public.workout_logs (program_id, session_id);

create table if not exists public.set_logs (
  id                   uuid primary key default gen_random_uuid(),
  workout_log_id       uuid not null references public.workout_logs (id) on delete cascade,
  item_order           int not null,         -- SessionItems.order in the plan
  set_no               int not null check (set_no >= 1),
  exercise_id_planned  text not null,
  exercise_id_actual   text not null,        -- differs when swapped for an alternative
  reps                 numeric check (reps >= 0),   -- numeric: "30s" holds are stored as seconds
  load_kg              numeric,
  load_text            text,                 -- "BW", "červená guma"… when there is no number
  rir                  numeric check (rir between 0 and 10),
  done_at              timestamptz not null default now(),
  unique (workout_log_id, item_order, set_no)
);

create table if not exists public.test_results (
  id          uuid primary key default gen_random_uuid(),
  program_id  text not null references public.programs (id) on delete cascade,
  test_id     text not null,
  date        date not null,
  value       numeric,
  value_text  text,   -- pass/fail and other non-numeric results
  note        text check (char_length(note) <= 1000),
  created_at  timestamptz not null default now()
);
create index if not exists test_results_test_idx on public.test_results (program_id, test_id, date);

create table if not exists public.gate_status (
  id           uuid primary key default gen_random_uuid(),
  program_id   text not null references public.programs (id) on delete cascade,
  gate_id      text not null check (gate_id ~ '^G[0-3]$'),
  achieved_on  date not null,
  note         text check (char_length(note) <= 1000),
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Calendar link
-- ---------------------------------------------------------------------------

alter table public.planned_workouts add column if not exists program_version_id uuid
  references public.program_versions (id) on delete set null;
alter table public.planned_workouts add column if not exists program_session_id text;
alter table public.planned_workouts drop constraint if exists planned_workouts_source_check;
alter table public.planned_workouts add constraint planned_workouts_source_check
  check (source in ('manual', 'excel', 'program'));
create unique index if not exists planned_workouts_program_session_idx
  on public.planned_workouts (program_version_id, program_session_id)
  where program_session_id is not null;

-- ---------------------------------------------------------------------------
-- updated_at triggers, RLS, grants
-- ---------------------------------------------------------------------------

drop trigger if exists programs_updated_at on public.programs;
create trigger programs_updated_at before update on public.programs
  for each row execute function public.set_updated_at();
drop trigger if exists workout_logs_updated_at on public.workout_logs;
create trigger workout_logs_updated_at before update on public.workout_logs
  for each row execute function public.set_updated_at();

do $$
declare t text;
begin
  foreach t in array array[
    'programs', 'program_versions', 'program_phases', 'program_weeks', 'program_sessions',
    'program_session_items', 'program_exercises', 'program_exercise_alternatives', 'program_tests',
    'program_gates', 'program_sources', 'workout_logs', 'set_logs', 'test_results', 'gate_status'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "owner full access" on public.%I', t);
    execute format(
      'create policy "owner full access" on public.%I for all to authenticated '
      'using ((select public.is_owner())) with check ((select public.is_owner()))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    -- Share pages run on the server with the service role and only read.
    execute format('grant select on public.%I to service_role', t);
  end loop;
end $$;
commit;
