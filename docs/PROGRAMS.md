# Talon – modul „Programy“ (specifikace pro Claude Code)

> Ulož do repozitáře Talonu jako `docs/PROGRAMS.md` a přidej do `ROADMAP.md` jako **Fázi 7**. Datový kontrakt je `docs/PROGRAM-DATA-SCHEMA.md` (zkopíruj sem `DATA-SCHEMA.md`).

## Cíl
Importovat tréninkový program z Excelu a zobrazit ho **interaktivně** ve stylu Talonu. Funguje i jako „PDF, na které se dá klikat“: celý program jde číst jako dokument, ale každý cvik, série a pauza je interaktivní.

## Funkce
1. **Import** (owner): nahrát `.xlsx` → validace podle schématu (přehledný seznam chyb) → náhled → uložit jako novou verzi programu. Předchozí verze zůstávají.
2. **Program jako dokument** (`/programs/[id]`): úvod, fáze, brány, týdny, jednotky a knihovna. Navigace obsahem vlevo, akcentové barvy Talonu. Všechno online, bez PDF: klepnutím na cvik, opakování, zátěž, tempo, pauzu nebo štítek se otevře vysvětlení.
3. **Napojení na kalendář:** jednotky programu se zobrazí jako `planned_workouts` (fáze 4 Talonu). Odjetý trénink z Garminu se k nim páruje jako dosud.
4. **Jednotka v tréninkovém režimu** (`/programs/[id]/session/[sid]`), optimalizovaná pro mobil:
   - Každá série je řádek se zaškrtávátkem. Lze zapsat skutečnou zátěž, opakování a RIR (předvyplněno plánem).
   - **Odpočet pauzy** se spustí po odškrtnutí série (pauza z plánu, ±15 s, zvuk a vibrace na konci).
   - **Klik na cvik** otevře detail (co, k čemu, provedení, chyby, koleno, video).
   - **„Vyměnit“** ukáže 5 alternativ seřazených podle podobnosti, s vybavením a situací. Výměna se uloží do záznamu tréninku a do plánu se nezapisuje.
   - Superserie jsou vizuálně spojené. Štítek důkazů (barevný chip) a varování brány kolene.
5. **Knihovna cviků** (`/exercises`): filtr podle kategorie, vybavení a štítku, fulltext.
6. **Log a progrese:** zapsané série → graf progrese cviku (e1RM, objem), plnění plánu za týden. **Testy a brány:** zadání výsledku testu → tabulka a graf proti cílům C1–C4, stav bran G0–G3.
7. **Sdílený pohled pro strýce:** program, plnění a testy jen ke čtení, Programy přes odkaz upravit nejde. Zápis přes tajný odkaz umí jen komentáře k tréninkům (autor „Trenér“) a s právem `share_links.can_edit_plan` běhy v kalendáři (`planned_workouts` se zdrojem `manual`/`excel`).

## Datový model (doplněk k ARCHITECTURE.md)
`programs`, `program_versions`, `phases`, `program_weeks`, `program_sessions`, `session_items`, `exercises`, `exercise_alternatives`, `tests`, `test_results`, `gates`, `gate_status`, `sources`, `workout_logs` (session instance), `set_logs` (session_item_id, set_no, exercise_id_actual, reps, load, rir, done_at). Tabulky odpovídají listům Excelu 1:1. Logy patří k instanci tréninku, ne k plánu.

## Akceptační kritéria
- Ukázkový `program-template.xlsx` se naimportuje bez chyb. Rozbitý soubor ukáže chyby s číslem listu a řádku.
- Na telefonu jde odcvičit celou jednotku: série, odpočet pauz, výměna cviku, zápis. Žádný horizontální scroll.
- PDF export obsahuje všechny týdny a celou knihovnu, s barvami Talonu.
