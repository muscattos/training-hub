-- Exercise library (roadmap Phase 9a).
--
-- One table for every exercise in the app:
--   * owner_id IS NULL   → built-in library (seeded from lib/exercises/seed-data.ts), read-only for users.
--   * owner_id = a user  → that user's own exercise; private by default, "public" = visible to every
--                          signed-in user (the community library in Phase 11).
--   * forked_from        → the exercise it was copied from ("Kopírovat do mých"), so copies can be counted.
--
-- Unlike the older tables (one owner, public.is_owner()), this table is multi-user from the start:
-- RLS compares owner_id with auth.uid(), so opening sign-ups later needs no change here.
--
-- Lists (muscles, equipment, steps…) are text arrays. Allowed values live in lib/exercises/vocab.ts and
-- are checked by the app; the database checks only sizes, so adding a muscle or tool needs no migration.
--
-- Safe to run twice. Runs in one transaction. Then run supabase/seed/exercises.sql to fill the library.

begin;

create table if not exists public.exercises (
  id                 uuid primary key default gen_random_uuid(),
  owner_id           uuid references auth.users (id) on delete cascade default auth.uid(),
  slug               text check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),  -- stable key of built-in rows
  name               text not null check (char_length(name) between 1 and 120),
  name_en            text check (char_length(name_en) <= 120),
  pattern            text not null check (char_length(pattern) <= 40),
  primary_muscles    text[] not null default '{}' check (cardinality(primary_muscles) between 1 and 10),
  secondary_muscles  text[] not null default '{}' check (cardinality(secondary_muscles) <= 15),
  equipment          text[] not null default '{}' check (cardinality(equipment) <= 10),
  level              text not null default 'beginner' check (level in ('beginner', 'intermediate', 'advanced')),
  unilateral         boolean not null default false,
  description        text check (char_length(description) <= 2000),
  setup              text check (char_length(setup) <= 2000),
  steps              text[] not null default '{}' check (cardinality(steps) <= 15),
  cues               text[] not null default '{}' check (cardinality(cues) <= 15),
  common_errors      text[] not null default '{}' check (cardinality(common_errors) <= 15),
  video_url          text check (video_url ~ '^https://\S+$'),
  visibility         text not null default 'private' check (visibility in ('private', 'public')),
  forked_from        uuid references public.exercises (id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  -- built-in rows are always public and always have a slug
  check (owner_id is not null or (slug is not null and visibility = 'public'))
);

create unique index if not exists exercises_builtin_slug_key on public.exercises (slug) where owner_id is null;
create index if not exists exercises_owner_idx on public.exercises (owner_id);
create index if not exists exercises_forked_from_idx on public.exercises (forked_from);

-- updated_at (same trigger function as the other tables)
drop trigger if exists exercises_updated_at on public.exercises;
create trigger exercises_updated_at before update on public.exercises
  for each row execute function public.set_updated_at();

-- RLS: read built-in, own and public rows; write only own rows.
alter table public.exercises enable row level security;

drop policy if exists "read built-in, own and public" on public.exercises;
create policy "read built-in, own and public" on public.exercises for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()) or visibility = 'public');

drop policy if exists "insert own" on public.exercises;
create policy "insert own" on public.exercises for insert to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists "update own" on public.exercises;
create policy "update own" on public.exercises for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

drop policy if exists "delete own" on public.exercises;
create policy "delete own" on public.exercises for delete to authenticated
  using (owner_id = (select auth.uid()));

grant select, insert, update, delete on public.exercises to authenticated;
grant select on public.exercises to service_role;

commit;
