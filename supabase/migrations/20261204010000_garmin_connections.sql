-- Each user can connect their own Garmin (approved by Jakub 2026-12-04).
--
-- A user creates a Personal API key in their own Garmin Connect account and pastes it in Profil.
-- The server encrypts it (AES-256-GCM, secret only on the server) before it is stored, so the database
-- never holds the key in plain text. The hourly sync then pulls activities for every connected user.
-- The owner's key in Vercel (GARMIN_API_KEY) keeps working; a key saved here takes precedence.
--
-- Safe to run twice. Runs in one transaction.

begin;

create table if not exists public.garmin_connections (
  user_id        uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  key_encrypted  text not null check (char_length(key_encrypted) between 20 and 4000),  -- "v1:<iv>:<tag>:<data>" base64
  key_hint       text check (char_length(key_hint) <= 8),                             -- last 4 characters, to recognise it
  expires_on     date,                                                                -- when the user says the key expires
  last_sync_at   timestamptz,
  last_status    text check (last_status in ('ok', 'error')),
  last_error     text check (char_length(last_error) <= 2000),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

drop trigger if exists garmin_connections_updated_at on public.garmin_connections;
create trigger garmin_connections_updated_at before update on public.garmin_connections
  for each row execute function public.set_updated_at();

alter table public.garmin_connections enable row level security;
drop policy if exists "own rows" on public.garmin_connections;
create policy "own rows" on public.garmin_connections for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.garmin_connections from anon;
grant select, insert, update, delete on public.garmin_connections to authenticated;
-- the hourly sync (secret key) reads every connection and writes the sync status
grant select, update on public.garmin_connections to service_role;

commit;
