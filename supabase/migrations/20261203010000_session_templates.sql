-- Training session templates ("jednotky", roadmap Phase 9b).
--
-- A template is a reusable session built from exercises: title, kind, notes and an ordered list of
-- items. Items live in one jsonb column instead of a child table because a session is always loaded
-- and saved as a whole: one row = one atomic save, simple RLS, no ordering bookkeeping. The app
-- validates the item shape (lib/sessions/validate.ts); the database only checks it is a short array.
--
-- Item: { exercise_id: uuid | null, name: text, superset: bool (joined with the previous item),
--         sets: int, reps: text, load: text | null, rest_s: int | null, tempo: text | null, note: text | null }
-- The exercise name is copied into the item, so a session still reads well if the exercise is deleted.
--
-- Multi-user from the start, same rules as public.exercises: read own and public, write only own.
-- Safe to run twice. Runs in one transaction.

begin;

create table if not exists public.session_templates (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null references auth.users (id) on delete cascade default auth.uid(),
  title        text not null check (char_length(title) between 1 and 120),
  kind         text not null default 'strength' check (char_length(kind) <= 40),
  description  text check (char_length(description) <= 2000),
  duration_min int check (duration_min between 1 and 600),
  items        jsonb not null default '[]'::jsonb
               check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 60),
  visibility   text not null default 'private' check (visibility in ('private', 'public')),
  forked_from  uuid references public.session_templates (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists session_templates_owner_idx on public.session_templates (owner_id, updated_at desc);
create index if not exists session_templates_forked_from_idx on public.session_templates (forked_from);

drop trigger if exists session_templates_updated_at on public.session_templates;
create trigger session_templates_updated_at before update on public.session_templates
  for each row execute function public.set_updated_at();

alter table public.session_templates enable row level security;

drop policy if exists "read own and public" on public.session_templates;
create policy "read own and public" on public.session_templates for select to authenticated
  using (owner_id = (select auth.uid()) or visibility = 'public');

drop policy if exists "insert own" on public.session_templates;
create policy "insert own" on public.session_templates for insert to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists "update own" on public.session_templates;
create policy "update own" on public.session_templates for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

drop policy if exists "delete own" on public.session_templates;
create policy "delete own" on public.session_templates for delete to authenticated
  using (owner_id = (select auth.uid()));

grant select, insert, update, delete on public.session_templates to authenticated;
grant select on public.session_templates to service_role;

commit;
