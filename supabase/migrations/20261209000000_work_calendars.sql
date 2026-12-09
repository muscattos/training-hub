-- Work shifts from the user's Google Calendar next to the training plan (approved by Jakub 2026-12-09).
--
-- The user pastes the calendar's "secret address in iCal format" in Profil. The server encrypts it
-- (AES-256-GCM, like the Garmin key), so the database never holds the address in plain text. The app
-- reads the calendar live whenever the calendar or a training is opened, so changed shifts show up
-- on their own; nothing from the work calendar is copied into the database.
--
-- Safe to run twice. Runs in one transaction.

begin;

create table if not exists public.work_calendars (
  user_id        uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  url_encrypted  text not null check (char_length(url_encrypted) between 20 and 4000),  -- "v1:<iv>:<tag>:<data>" base64
  url_hint       text check (char_length(url_hint) <= 80),                              -- e.g. the calendar's e-mail part, to recognise it
  show_to_coach  boolean not null default true,                                         -- shifts in the coach's share view
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

drop trigger if exists work_calendars_updated_at on public.work_calendars;
create trigger work_calendars_updated_at before update on public.work_calendars
  for each row execute function public.set_updated_at();

alter table public.work_calendars enable row level security;
drop policy if exists "own rows" on public.work_calendars;
create policy "own rows" on public.work_calendars for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.work_calendars from anon;
grant select, insert, update, delete on public.work_calendars to authenticated;
-- the coach's share view (secret key, scoped to one user and read-only) shows the shifts
grant select on public.work_calendars to service_role;

commit;
