-- Left/right results for tests measured on both sides (mobility tests M0–M4 of Projekt 102).
--
-- One row per side: side = 'L' or 'R'. Tests without sides keep side = NULL, so existing rows stay valid.
-- Which tests have sides is read from the program (protocol text "L/P"), see lib/programs/sides.ts.
--
-- Additive only (one nullable column), safe to run twice. RLS on test_results is unchanged.

begin;

alter table public.test_results add column if not exists side text;

alter table public.test_results drop constraint if exists test_results_side_check;
alter table public.test_results add constraint test_results_side_check check (side is null or side in ('L', 'R'));

commit;
