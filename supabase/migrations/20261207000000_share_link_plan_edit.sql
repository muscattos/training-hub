-- Share links that may edit the plan (the coach plans runs in the calendar through his link).
--
-- can_edit_plan = true: the link may add, change, move and delete planned_workouts with source
-- 'manual' or 'excel' and import a plan sheet. Everything else stays read-only. The check is done on
-- the server for every write (app/s/[token]/calendar/actions.ts), the link itself never gets a
-- database role: share pages use the service role scoped to the athlete (lib/supabase/scoped.ts).
--
-- Additive only (one column, default false = existing links stay read-only), safe to run twice.
-- RLS on share_links is unchanged (owner only).

begin;

alter table public.share_links add column if not exists can_edit_plan boolean not null default false;

commit;
