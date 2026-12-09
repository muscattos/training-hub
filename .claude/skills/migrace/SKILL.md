---
name: migrace
description: Napíše novou Supabase migraci pro Talon podle zavedeného vzoru (RLS, granty, idempotence) a připraví SQL pro ruční spuštění v SQL Editoru. Použij při každé změně databázového schématu.
argument-hint: <co se mění>
---
Změna schématu: $ARGUMENTS

**Změnu schématu musí Jakub předem schválit (CLAUDE.md).** Pokud ještě neschválil, popiš ji v 3–5 větách (tabulky, sloupce, proč) a zeptej se. Nevratné operace (drop, delete, změna typu s ztrátou dat) vždy se zálohou a výslovným souhlasem.

Vzor (podle `supabase/migrations/`, nejnovější soubory jsou nejlepší příklad):
1. Soubor `supabase/migrations/YYYYMMDDHHMMSS_snake_case.sql`, časové razítko novější než poslední migrace. Už existující migrace **nikdy neupravuj** (hook to blokuje), napiš novou.
2. Hlavička: anglický komentář co a proč, „approved by Jakub <datum>“, „Safe to run twice. Runs in one transaction.“ Celé v `begin; … commit;`.
3. Idempotence: `create table if not exists`, `add column if not exists`, `drop policy if exists` před `create policy`, `drop trigger if exists` před `create trigger`.
4. Každá nová tabulka:
   - `user_id uuid … default auth.uid() references auth.users (id) on delete cascade`
   - `alter table … enable row level security;`
   - policy `"own rows"` `for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))`
   - `revoke all on … from anon;` a `grant select, insert, update, delete on … to authenticated;` (projekt granty sám nepřidává, bez nich „permission denied“)
   - `grant … to service_role` jen když to potřebuje serverový kód (sdílený pohled, cron), s komentářem proč
   - `updated_at` přes trigger `public.set_updated_at()`
5. Indexy na sloupce, podle kterých se filtruje (`user_id`, datum).
6. Kód musí fungovat i **před** spuštěním migrace (fallback na chybějící tabulku/sloupec), protože Jakub SQL pouští ručně, často až u PC.
7. Zkopíruj SQL do `/mnt/project-files/sql/<stejný název>.sql` (pokud ta složka existuje) a v odpovědi ho přilož s pokynem: Supabase → SQL Editor → vložit → Run. U `drop … if exists` napiš, že varování „destructive operation“ je v pořádku.
8. Přidej řádek do `lib/db-status/migrations.ts` (`MIGRATION_CHECKS`: soubor, český popis, `select … limit 0` na tabulku/sloupec, který migrace vytváří). Test `migrations.test.ts` jinak selže. Díky tomu Jakub v Profilu → Stav databáze uvidí, jestli SQL už běželo.
9. Aktualizuj schéma v `docs/ARCHITECTURE.md` a `sql/kontrola_stavu.sql` v project files, pokud existuje.
10. Po napsání pusť agenta `security-reviewer` na migraci.
