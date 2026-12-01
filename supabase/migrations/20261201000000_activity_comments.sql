-- Comments on activities: a small chat between the athlete (owner, signed in)
-- and the coach (anonymous visitor of a share link).
--
-- * The owner reads and writes through RLS like every other table.
-- * The coach never talks to the database directly. The server validates the
--   share token and inserts with the service role, always with author = 'coach'.
--   The share view can only ADD comments; it cannot edit or delete anything.

create table public.activity_comments (
  id           uuid primary key default gen_random_uuid(),
  activity_id  uuid not null references public.activities (id) on delete cascade,
  author       text not null check (author in ('owner', 'coach')),
  body         text not null check (char_length(btrim(body)) between 1 and 2000),
  -- Which share link wrote a coach comment (kept for audit, cleared if the link is deleted)
  share_token  text references public.share_links (token) on delete set null,
  created_at   timestamptz not null default now(),
  check (author = 'coach' or share_token is null)
);

create index activity_comments_activity_idx on public.activity_comments (activity_id, created_at);
create index activity_comments_token_idx on public.activity_comments (share_token, created_at);

alter table public.activity_comments enable row level security;

create policy "owner full access" on public.activity_comments
  for all to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));

revoke all on public.activity_comments from anon;
grant select, insert, update, delete on public.activity_comments to authenticated;
-- Share pages run on the server with the service role: they read comments and add coach comments.
grant select, insert on public.activity_comments to service_role;
