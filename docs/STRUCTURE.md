# Talon – mapa aplikace

Kde co je, ať se dá v kódu rychle zorientovat. Kód je rozdělený stejně jako navigace: **5 sekcí**, každá má
svou složku stránek a své komponenty. Navigaci (sekce, podzáložky, co patří kam) určuje jediný soubor
[`lib/navigation.ts`](../lib/navigation.ts).

## Sekce

| Sekce | Podzáložky | URL | Stránky (`app/(owner)/…`) | Komponenty | Logika (`lib/…`) |
|---|---|---|---|---|---|
| **Dnes** | – | `/`, `/checkin` | `(today)/` | `today/`, `checkin/` | `today/`, `checkin/`, `comments/` |
| **Kalendář** | – | `/calendar`, `/calendar/<id>` (trénink z kalendáře) | `(plan)/calendar/` | `calendar/` | `calendar/`, `plan/`, `work-calendar/` |
| **Trénink** | Programy · Jednotky · Cviky | `/programs`, `/sessions`, `/exercises` | `(training)/` | `programs/`, `sessions/`, `exercises/` | `programs/`, `sessions/`, `exercises/` |
| **Výkon** | Přehled · Aktivity · Síla · Zdraví | `/performance`, `/activities`, `/activity/<id>`, `/performance/strength`, `/performance/health` | `(performance)/` | `overview/`, `activity/`, `strength/`, `health/`, `charts/`, `map/` | `overview/`, `activities/`, `strength/`, `health/`, `analytics/`, `fit/` |
| **Profil** | – | `/settings` | `(profile)/settings/` | `settings/` | `settings/`, `garmin/`, `share/`, `invites/` |

**Odcvičení jednotky** má dvě obrazovky: jednotka programu (`components/programs/workout-mode.tsx`, navíc brány, koleno, výměna cviku, RIR) a vlastní jednotka (`components/sessions/session-run.tsx`). Společné díly (pauza se zvukem, odpočet výdrží L → P, průběh, „minule“ a návrh zátěže, nezhasínání obrazovky) jsou v `components/workout/` a `lib/workout/`, takže se obě chovají stejně.

**Trénink z kalendáře** (`/calendar/<id>`) je jedna stránka pro každý záznam v kalendáři (jednotka, jednotka programu, běh od trenéra): obsah, „Odcvičit“, „Odcvičeno“ (`lib/workout/logged*.ts`, `components/workout/logged-workouts.tsx`), spárovaná aktivita a tlačítko „Plánování“ (`components/calendar/planning-button.tsx`). Stará adresa `/sessions/planned/<id>` sem přesměruje.

**Rozepsaný trénink** drží `components/workout/use-workout-draft.ts` v `localStorage` (čisté funkce v `lib/workout/draft.ts`); odškrtnuté série jsou hned v databázi.

**Ukládání bez signálu**: všechna ukládání při odcvičení (série, odškrtnutí, dokončení) jdou přes frontu `lib/workout/save-queue.ts` (hook `components/workout/use-save-queue.ts`). Běží jedno po druhém; když požadavek neprojde, zkouší se znovu (1 s, 2 s … 30 s, hned po návratu připojení). Offline čeká, dokud signál nebude; online to po 5 pokusech vzdá a ukáže chybu. `components/workout/save-status.tsx` ukáže „Bez signálu: N záznamů čeká“ a zavření stránky se s neuloženým zeptá.

**Stránka Dnes**: briefing nahoře (`components/today/briefing.tsx`: připravenost přes `ReadinessReadout` a `ReadinessScale`, úkol na dnes, zítra), stavové ikony `components/today/status-mark.tsx`, společné rozvržení `components/layout/page-header.tsx` a `section.tsx`; plán na dnes a stav odcvičení (`lib/today/plan.ts`: `workoutStates`, `planAction`), „Tento týden“ (`lib/today/week.ts`, `components/today/week-card.tsx`, součty sdílí s týdenním e-mailem přes `totalsFor` v `lib/weekly/build.ts`), mobilita (`lib/today/mobility.ts`). Data načítá `lib/today/queries.ts`.

**Design systém (Talon)**: pravidla v `DESIGN.md`, tokeny v `app/globals.css` (`:root` světlé, `[data-theme="dark"]` tmavé, utility `num`, `label-caps`, `notch`). Barvy pro canvas a e-mail (uPlot, Leaflet, e-mail) jsou hex v `lib/design/palette.ts` (zóny, série, stavy), jméno a značka v `lib/brand.ts` + `components/layout/talon-mark.tsx`. Rozdělení čísla a jednotky v dlaždicích `lib/design/units.ts`. Třídy pro nativní `<select>` a `<textarea>` jsou v `lib/design/fields.ts`. Veřejný manuál `app/design/page.tsx` a ukázky obrazovek s vymyšlenými daty z `lib/design/sample.ts`: `app/design/today`, `prehled`, `kalendar` (+ `kalendar/feed/route.ts`), `sila`, `zdravi`.

**Jednotky z plánu**: `lib/sessions/from-program.ts` (jedna jednotka na název, převod řádků programu) a `lib/sessions/program-db.ts`, stránka `/sessions/program/<program>/<session>`.

**Bez signálu a chyby**: service worker (`lib/pwa/service-worker.ts`, servírovaný z `app/sw.js/route.ts`, registruje `components/pwa/register-sw.tsx`) nic necachuje, jen když se stránka nenačte, ukáže českou obrazovku „Jsi bez připojení“ a sám ji po návratu signálu znovu načte. Chyby stránek ukazují `app/(owner)/error.tsx`, `app/s/[token]/error.tsx`, `app/global-error.tsx` (společné `components/layout/error-view.tsx`), neznámá adresa `app/not-found.tsx`. Tlačítka obyčejných server-action formulářů: `components/ui/submit-button.tsx`.

**Směny z pracovního kalendáře**: čtečka iCal `lib/work-calendar/ics.ts` (čisté funkce + testy), kontrola adresy `lib/work-calendar/url.ts`, uložení a stažení `lib/work-calendar/db.ts` (`loadShifts` nikdy nespadne, bez kalendáře vrátí prázdno). V kalendáři přes `loadCalendarEvents` (`shiftEvent` v `lib/calendar/events.ts`), jinde řádek `components/calendar/shift-line.tsx` (stránka tréninku, briefing Dnes), nastavení `components/settings/work-calendar.tsx`.

**Pásmo v grafech**: `lib/analytics/band.ts` (čas pod / v / nad, zóny) a `components/charts/band-control.tsx` pod každým grafem v `stream-charts.tsx`.

**Testy na obě strany** (mobilitní testy M0–M4): `lib/programs/sides.ts` pozná test podle „L/P“ v protokolu, ukládá se jeden řádek na stranu (`test_results.side`), zobrazení v `components/programs/progress-view.tsx`.

Složky v závorkách jsou *route groups* Next.js: v URL se neobjeví, jen třídí stránky podle sekce.

**Registrace s pozvánkou** je `app/signup/` (veřejná stránka), pozvánky a jméno se spravují v Profilu. **Zapomenuté heslo kamaráda**: vlastník vytvoří odkaz v Profilu (`components/settings/recovery-link.tsx`, `lib/login/recovery.ts`), přistane na `app/auth/callback`. HTTP hlavičky: `lib/security/headers.ts`. **Stav databáze** (vlastník, Profil): `components/settings/db-status.tsx`, `lib/db-status/` (kontrola každé migrace).

**Týdenní souhrn e-mailem**: výpočet `lib/weekly/build.ts`, HTML `lib/weekly/email.ts`, data `lib/weekly/queries.ts`, odeslání `lib/email/resend.ts`. Spouští ho `app/api/cron/weekly-summary/` (GitHub Actions v pondělí), náhled je `app/api/weekly-summary/preview/` (odkaz v Profilu).

**Kdo co vidí:** každý uživatel jen svoje data (RLS). Kód s tajným klíčem (sdílený pohled, Garmin cron) jde vždy přes `scopeToUser` v `lib/supabase/scoped.ts`.

**Sdílený pohled pro trenéra** (`/s/<token>`, jen čtení) je v `app/s/[token]/` a používá stejné komponenty. Odkaz s právem úprav plánu (`share_links.can_edit_plan`, zapíná se v Profilu) dostane v kalendáři `components/calendar/coach-calendar.tsx` se server actions `app/s/[token]/calendar/actions.ts`; zápisy plánu sdílí s vlastníkem `lib/plan/mutations.ts`, co trenér smí měnit, říká `lib/share/plan-edit.ts`.
Jeho navigace je `sharedSections()` v `lib/navigation.ts`: Přehled (s podzáložkami Síla a Zdraví, bez váhy), Kalendář, Program.

## Pravidla, ať to zůstane přehledné
- **Stránka (`page.tsx`) jen načte data a poskládá komponenty.** Výpočty patří do `lib/`, vzhled do `components/`.
- **`lib/<oblast>/`**: čisté funkce (`*.ts` + `*.test.ts`) a dotazy do databáze (`queries.ts` nebo `db.ts`, `import "server-only"`).
- **`components/<oblast>/`**: jeden soubor = jedna věc na obrazovce. Sdílené kousky (`layout/`, `ui/`) jsou zvlášť.
- **Server actions** (`actions.ts`) leží vedle stránky, která je používá.
- **Nová stránka v existující sekci:** přidej složku do route group sekce. Má-li být podzáložkou, doplň ji do `tabs` v `lib/navigation.ts`.
- **Nová sekce:** záměrně ne. Spodní lišta na mobilu unese 5 položek. Nové věci patří jako podzáložka do existující sekce.

## Harness pro Claude Code
`.claude/settings.json` (oprávnění a hooky), `.claude/hooks/` (ochrana `.env` a nasazených migrací, typecheck + testy na konci tahu, `npm ci` v cloudu), `.claude/agents/` (kontroloři bezpečnost, logika, testy), `.claude/skills/` (`/krok`, `/migrace`, `/stranka`, `/kontrola`, `/docs-sync`, `/vydani`). Návod: [`WORKFLOW.md`](WORKFLOW.md).

## Výhled
- **Později (trenér a svěřenci):** trenér dostane místo „Dnes“ sekci *Svěřenci*. Kalendář a Výkon svěřence uvidí se stejnými komponentami.
- **Fáze 11 (komunita):** podzáložka Trénink → *Objevit*, žádná nová sekce.
