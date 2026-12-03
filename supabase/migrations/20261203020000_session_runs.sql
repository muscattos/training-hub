-- Sessions in the calendar and in the workout mode (roadmap Phase 9b, part 2).
--
-- 1. planned_workouts: a session template put into the calendar is a COPY (session_items), so editing
--    one Wednesday doesn't change the template, and editing the template doesn't rewrite past plans.
--    session_template_id only remembers where the copy came from.
-- 2. workout_logs: until now every log belonged to a program session. A log can now also be a session
--    from the editor: it keeps a copy of what was planned (title + items) next to the logged sets.
--    program_id / session_id become optional; one of "program" or "items" must be present.
-- 3. An index for "last time" (the most recent sets of an exercise).
--
-- Existing rows are not changed. Safe to run twice. Runs in one transaction.
-- The editor's "destructive operations" warning refers to the "drop constraint if exists" lines, which
-- only replace a check with a wider one.

begin;

-- 1. Calendar copy of a session ------------------------------------------------
alter table public.planned_workouts add column if not exists session_template_id uuid
  references public.session_templates (id) on delete set null;
alter table public.planned_workouts add column if not exists session_items jsonb;
alter table public.planned_workouts drop constraint if exists planned_workouts_session_items_check;
alter table public.planned_workouts add constraint planned_workouts_session_items_check
  check (session_items is null or (jsonb_typeof(session_items) = 'array' and jsonb_array_length(session_items) <= 60));
alter table public.planned_workouts drop constraint if exists planned_workouts_source_check;
alter table public.planned_workouts add constraint planned_workouts_source_check
  check (source in ('manual', 'excel', 'program', 'template'));

-- 2. Workout logs of editor sessions -------------------------------------------
alter table public.workout_logs alter column program_id drop not null;
alter table public.workout_logs alter column session_id drop not null;
alter table public.workout_logs add column if not exists session_template_id uuid
  references public.session_templates (id) on delete set null;
alter table public.workout_logs add column if not exists title text check (char_length(title) <= 120);
alter table public.workout_logs add column if not exists items jsonb;
alter table public.workout_logs drop constraint if exists workout_logs_items_check;
alter table public.workout_logs add constraint workout_logs_items_check
  check (items is null or (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 60));
alter table public.workout_logs drop constraint if exists workout_logs_source_check;
alter table public.workout_logs add constraint workout_logs_source_check
  check ((program_id is not null and session_id is not null) or items is not null);
create index if not exists workout_logs_planned_idx on public.workout_logs (planned_workout_id);

-- 3. "Last time" lookups ---------------------------------------------------------
create index if not exists set_logs_exercise_idx on public.set_logs (exercise_id_actual, done_at desc);

commit;
