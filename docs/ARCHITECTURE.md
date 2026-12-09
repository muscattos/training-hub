# Talon – architektura

## Stack (vše na free tieru)
| Vrstva | Volba | Proč |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript** | Jeden jazyk na frontend i backend, snadné nasazení na Vercel |
| UI | **Tailwind CSS + shadcn/ui** | Rychlý a konzistentní vzhled, dobré na mobilu |
| DB + auth + soubory | **Supabase** (Postgres, Auth, Storage, RLS) | Hostovaná databáze se správou přímo v prohlížeči a přihlášením zdarma |
| Hosting + cron | **Vercel** (Hobby) + **GitHub Actions** (hodinový sync) | Nasazení z GitHubu; Vercel Hobby Cron běží jen 1× denně, proto hodinový sync spouští GitHub Actions |
| FIT parsing | **@garmin/fitsdk** (oficiální Garmin FIT SDK pro JS) | Oficiální dekodér, umí i developer fields |
| Grafy | **uPlot** pro dlouhé časové řady, **Recharts** pro přehledové grafy | uPlot zvládne desetitisíce bodů plynule |
| Mapa | **MapLibre GL** nebo **Leaflet** + OpenStreetMap dlaždice | Zdarma, bez API klíče. Mapy.cz API je volitelně možné nasadit později |
| Kalendář | **FullCalendar 6** (MIT: core, daygrid, list, interaction) | Měsíční, týdenní a seznamový pohled, drag & drop |
| Excel | vlastní čtečka/zapisovač `lib/sheet` (zip + XML, Node `zlib`) | SheetJS je na npm jen ve staré verzi se známými zranitelnostmi a jeho CDN je z vývojového prostředí nedostupné; šablona a čtení jednoho listu jsou malé, proto bez závislosti. Ověřeno na souborech z openpyxl a xlsxwriter. |
| Testy | **Vitest** | Unit testy analytiky |

## Tok dat
```
Garmin Fenix 6X Pro + HRM-Pro Plus
        │ sync přes Garmin Connect app
        ▼
Garmin Connect ──(Personal API, pull)──► /api/cron/garmin-sync  (GitHub Actions každou hodinu + tlačítko v Nastavení)
        │                                         │
   „Export Original“ FIT                          ▼
        └──────────► upload v UI ──► /api/activities/import
                                              │
                         1. uloží originální FIT → Supabase Storage (fit/<id>.fit)
                         2. dekóduje FIT (@garmin/fitsdk)
                         3. normalizuje → activities, laps, streams
                         4. spočítá analytiku → activity_metrics
                                              ▼
                                       Supabase Postgres
                                              ▼
                     Next.js stránky (owner = plný přístup, /s/<token> = jen čtení)
```

## Datový model (Postgres)
Skutečné schéma je v `supabase/migrations/`. Navíc oproti návrhu níže:
- **Víc uživatelů (fáze 10, migrace `20261204000000_multi_user.sql`):** každá tabulka má `user_id` a RLS `user_id = auth.uid()`. Hlavní tabulky ho berou ze session (`default auth.uid()`), podřízené (kola, metriky, komentáře, série, části programu) ho triggerem kopírují z rodiče, takže dítě nemůže patřit někomu jinému než rodič. Klíče „jeden řádek na den“ jsou teď na uživatele a den.
- `app_owner (user_id)` + `is_owner()`: vlastník aplikace (Jakub). Vytváří pozvánky (`invites`); jeho Garmin klíč může zůstat ve Vercel env (`GARMIN_API_KEY`).
- `garmin_connections`: každý uživatel si propojí vlastní Garmin klíčem Personal API, který si sám vytvoří v Garmin Connect. Server ho před uložením ověří a zašifruje (AES-256-GCM, klíč odvozený z `GARMIN_KEY_SECRET`, jinak ze `SUPABASE_SECRET_KEY`, `lib/garmin/key-crypto.ts`). Hodinový cron projde všechny propojené uživatele, každého přes `scopeToUser`. Pozor na podmínky Garminu: osobní klíč je určený pro vlastní použití; až bude aplikace veřejná, patří sem Garmin Starter program (OAuth).
- `work_calendars` (migrace `20261209000000_work_calendars.sql`): tajná adresa pracovního Google kalendáře (formát iCal), zašifrovaná stejně jako Garmin klíč (`lib/garmin/key-crypto.ts`, vlastní odvozený klíč `work-calendar-url/v1`), `url_hint` (ID kalendáře bez tajné části) a `show_to_coach`. Směny se do databáze nekopírují.
- `created_at`/`updated_at` s triggerem, CHECK omezení na výčtové sloupce, `laps (activity_id, idx)` unikátní.

```sql
athlete_settings (
  id, valid_from date,               -- verzování zón
  hr_max int, hr_rest int, lthr int, threshold_pace_s_per_km int,
  zone_model text,                   -- 'hrmax' | 'hrr' | 'lthr'
  zones jsonb                        -- [{name:'Z1', min:..., max:...}, ...]
)

activities (
  id uuid pk, source text,           -- 'garmin_api' | 'fit_upload'
  garmin_activity_id bigint unique null,
  sport text, sub_sport text, name text,
  start_time timestamptz, timezone text,
  elapsed_s int, moving_s int, distance_m real,
  ascent_m real, descent_m real,
  avg_hr int, max_hr int, avg_speed real, max_speed real,
  avg_cadence int, calories int,
  te_aerobic real null, te_anaerobic real null,
  has_gps bool, has_running_dynamics bool, has_power bool,
  fit_path text,                     -- cesta k originálu ve Storage
  streams_path text,                 -- gzip JSON s časovými řadami ve Storage
  rpe int null, feeling text null, notes text null, tags text[],
  planned_workout_id uuid null fk,
  created_at, updated_at
)

laps (id, activity_id fk, idx int, start_offset_s int, elapsed_s int, distance_m real,
      avg_hr int, max_hr int, avg_speed real, avg_cadence int, ascent_m real,
      avg_gct_ms real null, trigger text)

activity_metrics (activity_id pk fk,
  time_in_zones jsonb, trimp real, hr_tss real,
  decoupling_pct real null, efficiency_factor real null, cardiac_drift_pct real null,
  hr_recovery jsonb null, best_efforts jsonb, settings_id fk)   -- s jakými zónami se počítalo

planned_workouts (id uuid pk, date date, sport text, title text, description text,
  planned_duration_s int null, planned_distance_m real null, target_zone text null,
  structure jsonb null,              -- [{type:'warmup'|'interval'|'recovery'|'cooldown'|'repeat', ...}]
  source text,                       -- 'manual' | 'excel'
  status text)                       -- 'planned' | 'done' | 'partial' | 'skipped'

daily_health (date pk, resting_hr, hrv_ms, hrv_weekly_ms, hrv_status, sleep_s, sleep_score, sleep_deep/light/rem/awake_s, sleep_start, sleep_end, respiration_avg, body_battery, body_battery_charged, stress, weight_kg, updated_at)  -- data z hodinek, jeden řádek na den

share_links (token text pk, created_at, revoked_at null, privacy_zone_m int default 300, can_edit_plan bool default false)

activity_comments (id, activity_id fk → activities on delete cascade, author 'owner' | 'coach',
  body text 1–2000 znaků, share_token fk → share_links null, created_at)

sync_log (id, started_at, finished_at, status, new_activities int, error text)
```
**Časové řady** (tep, rychlost, souřadnice, výška, kadence, GCT, VO, délka kroku…) se **neukládají po řádcích do Postgresu**. Ukládají se jako komprimovaný sloupcový JSON do Storage `streams/<id>.json.gz` ve tvaru `{ t:[], hr:[], lat:[], ... }`. Zjednodušená verze pro grafy (max. ~2000 bodů) se počítá na serveru při vykreslení stránky, takže ve Storage je jen jeden soubor na aktivitu (šetří 1 GB free tieru). Stejný soubor nese i data bez vlastního sloupce: série z posilovny, Garmin čas v zónách a seznam zařízení.

**Detail aktivity:** server zmenší streams na ~2000 bodů a pošle je klientské komponentě: Leaflet + OSM dlaždice (trasa obarvená podle tepu, zatím relativně k rozsahu tepu v tréninku, zónové barvy přijdou ve Fázi 2) a uPlot grafy se sdíleným kurzorem, který posouvá značku na mapě. Grafy se zobrazí jen pro data, která v souboru jsou.

**Nahrávání FIT:** prohlížeč nahraje soubor rovnou do Storage `fit/<uuid>.fit` (Vercel funkce berou max. ~4,5 MB na požadavek), pak server action `importFit` soubor stáhne, dekóduje (`@garmin/fitsdk`), zkontroluje duplicitu (Garmin ID z názvu souboru, jinak stejný čas startu) a zapíše `activities`, `laps` a streams. Duplicitní nebo nečitelný soubor se ze Storage hned smaže.

## Struktura aplikace
Navigace má 5 sekcí (Dnes, Kalendář, Trénink, Výkon, Profil), definovaných v `lib/navigation.ts`. Stránky každé sekce jsou ve vlastní route group v `app/(owner)/`. Podrobná mapa „co je kde“ je v [`STRUCTURE.md`](STRUCTURE.md).

## Bezpečnost
- Veřejné registrace v Supabase Auth jsou vypnuté. Nový účet vznikne jen přes `/signup` s pozvánkovým kódem: server tajným klíčem atomicky „spotřebuje“ kód (`claim_invite`), založí potvrzeného uživatele (`auth.admin.createUser`, bez potvrzovacího e-mailu, protože vestavěné SMTP Supabase posílá jen členům týmu) a rovnou ho přihlásí. Pozvánky vytváří vlastník v Profilu (jednorázové, 14 dní).
- Přihlášení: e-mail + heslo (`signInWithPassword`, heslo si owner nastaví v Nastavení → Přihlášení přes `updateUser`), záložně magic link (PKCE, `/auth/callback`). Session cookie žije 400 dní (výchozí `@supabase/ssr`) a `proxy.ts` (v Next.js 16 náhrada `middleware.ts`) ji při každém požadavku obnovuje, nepřihlášené posílá na `/login`. Veřejné jsou jen `/login`, `/auth/*`, `/s/*`, `/api/cron/*`, manifest a ikony aplikace.
- PWA: `app/manifest.ts` + generované ikony (`app/icon.tsx`, `app/apple-icon.tsx`), takže se Talon dá přidat na plochu telefonu. Pozor: na iPhonu má aplikace z plochy vlastní cookies oddělené od Safari, proto je tam heslo nutné (odkaz z e-mailu se otevře v Safari).
- RLS na všech tabulkách: každý čte a zapisuje jen svoje řádky. Storage: soubory v složce `<user_id>/`; starší soubory v kořeni bucketu patří vlastníkovi.
- Kód s tajným klíčem (sdílený pohled, Garmin cron) obchází RLS, proto používá `scopeToUser` (`lib/supabase/scoped.ts`): ke každému čtení přidá `user_id = …`, do zápisů ho doplní a ve sdíleném pohledu (`readOnly`) zápisy úplně odmítne.
- Sdílený pohled (`/s/<token>`, `/s/<token>/calendar`, `/s/<token>/activity/<id>`) běží jen na serveru: `requireShare` (`lib/share/resolve.ts`) ověří formát tokenu a v `share_links` jeho platnost (neexistující nebo zrušený → 404) a pak čte tajným klíčem (service role), omezeným na data majitele odkazu (`scopeToUser`, jen čtení). Stránky volají jen čtecí funkce; jedinou výjimkou je server action `addCoachComment` (`app/s/[token]/activity/[id]/actions.ts`), která při každém volání znovu ověří token, napevno zapíše `author = 'coach'`, uloží, ze kterého odkazu komentář přišel, a pustí max. 30 komentářů na odkaz za hodinu. Odkaz s `can_edit_plan` (migrace `20261207000000_share_link_plan_edit.sql`) smí navíc plánovat: server actions v `app/s/[token]/calendar/actions.ts` při každém volání znovu ověří token a právo (`planEditorFor`), zapisují klientem omezeným na majitele odkazu a mění jen `planned_workouts` se zdrojem `manual`/`excel` (`COACH_PLAN_SOURCES`), včetně importu z Excelu a párování s aktivitami. Logika zápisu plánu je jedna pro vlastníka i trenéra (`lib/plan/mutations.ts`). Jinak upravit ani smazat nic nejde. Prohlížeč do Supabase nic nečte. Kalendář bere data z `/s/<token>/calendar/feed`. Stránky mají `noindex` a `Referrer-Policy: no-referrer`, aby token neunikl.
- **Privacy zóna** (`lib/share/privacy.ts`): ve sdíleném pohledu se skryjí všechny GPS body blíž než `privacy_zone_m` (výchozí 300 m) k prvnímu nebo poslednímu bodu trasy, tedy i průběh kolem domu uprostřed okruhu. Body se nahradí `null` (grafy zůstanou zarovnané) a mapa přes skrytý úsek nekreslí čáru. Surová data s polohou do prohlížeče nejdou, jen oříznutá trasa.
- Odkazy si každý spravuje v Profilu → Sdílení: vytvořit (token 32 náhodných bajtů, base64url), kopírovat, zrušit (`revoked_at`, platí hned).
- **Zapomenuté heslo** (`lib/login/recovery.ts`): e-mail od Supabase kamarádům nedojde, takže vlastník v Profilu vytvoří jednorázový odkaz (`auth.admin.generateLink` typu `recovery`, nic se neposílá) a pošle ho sám. Odkaz vede na `/auth/callback?token_hash=…&type=recovery`, `verifyOtp` přihlásí a přesměruje na `/settings?reset=1`, kde si uživatel nastaví heslo.
- **HTTP hlavičky** (`lib/security/headers.ts`, `next.config.ts`): HSTS, `nosniff`, `X-Frame-Options: DENY`, Permissions-Policy (povolené jen wake lock a schránka) a bezpečná podmnožina CSP (`frame-ancestors`, `base-uri`, `object-src`, `form-action`; skripty a styly by potřebovaly nonce). `/s/*` má `Referrer-Policy: no-referrer`, `/design/*` smí být v iframu na stejné doméně.
- **Šifrovaná tajemství uživatelů** (Garmin klíč, adresa pracovního kalendáře) používají `GARMIN_KEY_SECRET`; dokud není nastavené, Supabase tajný klíč. Čtení zkouší i starší klíče a Garmin klíč se po přečtení starým klíčem sám přešifruje (`lib/garmin/connections-db.ts`).
- **Stav migrací** (`lib/db-status/`): migrace se pouští ručně, proto Profil vlastníka u každé zkusí `select … limit 0` na tabulku/sloupec, který vytváří (u práv pro server tajným klíčem), a ukáže, co chybí.
- **Hlídání cronu** (`.github/workflows/cron-alert.yml`): po doběhnutí Garmin syncu nebo týdenního e-mailu otevře při selhání GitHub issue se štítkem `cron-alert` (sync až po 2 selháních po sobě) a po úspěchu ho zavře.
- Chyby z databáze se do prohlížeče neposílají, jen obecná česká hláška; detail jde do `console.error`.
- `GARMIN_*` tokeny a `SUPABASE_SERVICE_ROLE_KEY` jsou jen ve Vercel env a `.env.local`, nikdy v gitu.

## Analytika (lib/analytics, každá funkce s unit testem)
- **Time in zones:** součet `Δt` záznamů podle zóny, mezery v záznamu (pauzy) se nepočítají.
- **TRIMP (Banister):** `Σ Δt_min × HRr × 0.64 × e^(1.92 × HRr)`, kde `HRr = (HR − HRrest)/(HRmax − HRrest)`. Pro ženy jiné koeficienty, tady pro muže.
- **hrTSS:** `(trvání_h × IF²) × 100`, kde IF vychází z poměru vůči LTHR.
- **CTL/ATL/TSB:** exponenciálně vážené průměry denní zátěže (TRIMP nebo hrTSS), konstanty 42 a 7 dní, TSB = CTL(včera) − ATL(včera).
- **Aerobní decoupling (Pa:HR):** `(EF_1. polovina − EF_2. polovina) / EF_1. polovina × 100 %`. Počítá se jen u souvislých úseků bez rozcvičení (prvních 10 min se vynechává).
- **Efficiency factor:** průměrná rychlost (nebo NGP) / průměrný tep.
- **GAP (tempo upravené na sklon):** korekce podle sklonu (Minettiho model nákladů). Sklon se počítá z vyhlazené výšky.
- **Zotavení tepu:** HR na konci intervalu − HR po 60 s.
- **Best efforts:** posuvné okno přes vzdálenost a čas.
- **Detekce intervalů:** primárně z kol v hodinkách, sekundárně ze změny tempa nebo tepu.

## Limity free tieru (ověřeno 2026-11-30)
- **Vercel Hobby Cron** běží nejvýš 1× denně. Hodinový Garmin sync proto spouští GitHub Actions (`.github/workflows/garmin-sync.yml`, v :17 každou hodinu), které zavolá `POST /api/cron/garmin-sync` s `Authorization: Bearer <CRON_SECRET>`. Pro veřejný repozitář je to zdarma. GitHub naplánované workflow vypne po 60 dnech bez commitu, pak stačí v záložce Actions kliknout „Enable workflow“.
- **Region funkcí:** `vercel.json` drží funkce v `dub1` (Dublin), hned vedle Supabase (`eu-west-1`, Irsko). Výchozí `iad1` (USA) by každý dotaz do databáze posílal přes Atlantik. Na Hobby jde jeden region, změna je zdarma. **Výjimka:** `app/api/cron/garmin-relay/route.ts` je v `vercel.json` připnutý na `iad1` (viz Garmin relay níže).
- **Odezva navigace:** každá stránka má `loading.tsx` se skeletonem (`components/layout/page-skeleton.tsx`). Next.js pak dynamické stránky přednačte až po tuto hranici a klik reaguje hned. Nezávislé dotazy na stránce se spouští naráz přes `Promise.all`, ne jeden po druhém.
- **Vercel Functions** přijmou max. ~4,5 MB v těle požadavku. FIT soubory se proto nahrávají z prohlížeče přímo do Supabase Storage (podepsaná upload URL) a server je pak jen zpracuje.
- **Supabase Free**: 500 MB databáze, 1 GB Storage, projekt se po týdnu nečinnosti uspí. Odhad 0,3–0,5 MB souborů na hodinový běh, ověří se na reálném FIT ve fázi 1.

## Garmin Personal API (ověřeno v oficiální dokumentaci 2026-11-30)
- Klíč: connect.garmin.com → Settings → Personal API Token (`/app/settings/personalApiToken`), platnost 30/90/180/365 dní, jen pro osobní použití, pouze pull.
- Klíč se vymění za 24h access token: `POST https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token` s hlavičkou `Authorization: ApiKey <klíč>`. Refresh tokeny nejsou.
- Seznam aktivit: `GET /activitylist-service/activities/search/activities` (`start`, `limit`, `sortOrder`, `startDate`/`endDate` jako `YYYY-MM-DD` podle místního času startu), vrací pole `SummarizedActivityDTO` (`activityId`, `activityName`, `startTimeLocal`, `startTimeGMT`…).
- FIT: `GET /download-service/files/activity/{activityId}` vrací ZIP s FIT souborem. Rozbalí ho vlastní malá čtečka `lib/zip` (Node `zlib`, bez nové závislosti).
- Hlavičky podle oficiálního klienta Garminu (github.com/garmin/connect-personal-api-python): token `Accept: */*` a odpověď je holý JWT text; datová volání `Authorization: Bearer <JWT>` a `Accept: application/json`, stažení FIT `Accept: application/zip, application/x-zip-compressed, application/octet-stream`. Jiný `Accept` u tokenu vrací HTTP 406. Rate limity a hloubka historie nejsou zdokumentované.
- **Sync** (`lib/garmin/sync.ts`): od posledního startu v DB mínus 3 dny (první běh 30 dní) vylistuje aktivity, přeskočí známá `garmin_activity_id`, stáhne FIT a importuje stejnou cestou jako ruční upload. Max. 10 importů na běh, aby se vešel do Vercel funkce (`maxDuration = 60`); další běh pokračuje. Běh se zapisuje do `sync_log`, souběžný běh se odmítne (zámek vyprší po 10 min). Spouští se tlačítkem v Nastavení (jako přihlášený majitel, RLS) a každou hodinu z GitHub Actions. Backfill používá stejný běh s pevným `startDate` (formulář v Nastavení); známá `garmin_activity_id` se přeskakují, takže opakované kliknutí pokračuje tam, kde skončilo. Cron route nemá session, proto používá tajný klíč Supabase (`service_role`, obchází RLS); jedinou bránou je `CRON_SECRET` (min. 16 znaků, porovnání v konstantním čase).
- **Garmin relay** (`lib/garmin/relay.ts`, #44, ověřeno 4.–6. 12. 2026): token endpoint Garminu vrací z `dub1` HTTP 500 s prázdným tělem, i pro platný klíč, který odjinud funguje. V produkci proto všechna volání Garminu (`garminFetch`) jdou přes `POST /api/cron/garmin-relay`, funkci připnutou na `iad1`, autorizovanou `CRON_SECRET`. Relay pustí jen URL na Garmin, jen GET/POST a jen hlavičky `Authorization` a `Accept` (žádná otevřená proxy). Mimo produkci, v `iad1` nebo s `GARMIN_RELAY=off` se volá přímo; když relay neodpoví se značkou `x-garmin-relay`, klient zkusí volat přímo. Zbytek aplikace zůstává v `dub1` u databáze.
- Dokumentace: https://developer.garmin.com/gc-developer-program/personal/personal-api

## Struktura repozitáře
```
/app            stránky (App Router): (owner)/..., login, auth/..., s/[token]/..., api/...
/proxy.ts       ochrana rout a obnova session (Next.js 16 „proxy“, dříve middleware)
/components     UI komponenty (charts/, map/, calendar/, activity/)
/lib
  /fit          dekódování a normalizace FIT
  /garmin       klient Personal API, plán a běh synchronizace
  /zip          minimální čtečka ZIP (FIT z Garminu)
  /analytics    čisté funkce + testy
  /db           Supabase klient, typy
/supabase/migrations   SQL migrace
/fixtures       ukázkové FIT soubory (bez osobních tras, nebo v .gitignore)
/docs           SPEC, ARCHITECTURE, ROADMAP, STRUCTURE, RELEASE, WORKFLOW
/.claude        harness pro Claude Code: settings.json (oprávnění, hooky), hooks/, agents/, skills/
/.github        CI, cron workflowy (Garmin sync, týdenní e-mail), PR šablona, dependabot
```

Harness a postup práce popisuje [`WORKFLOW.md`](WORKFLOW.md), připravenost k vydání [`RELEASE.md`](RELEASE.md).

## Rucking a ruční typ aktivity
- `activities.activity_type` přepisuje sport z hodinek jen v UI (rucking, karate…). Původní `sport`/`sub_sport` zůstávají kvůli analytice.
- `load_kg`, `body_mass_kg`, `terrain` (koeficient η podle Pandolfa 1977: asfalt 1,0, cesta 1,1, lehký porost 1,2, hustý porost 1,5, bažina 1,8, písek 2,1) a `extra` (jsonb, volné dvojice název → hodnota).
- Odvozené hodnoty se počítají při zobrazení, neukládají se: kg·km, % tělesné váhy a energie podle Pandolfovy rovnice integrovaná po vzorcích (sklon z výšky na úseku ≥ 30 m, z kopce jako po rovině).
## Tepové zóny
- `athlete_settings` je verzovaná podle `valid_from`. Při uložení se do `zones` uloží snímek dolních hranic Z1–Z5 v bpm, takže pozdější změna modelu nepřepíše historii.
- Modely: %HRmax (50/60/70/80/90 %), %HRR Karvonen (stejná procenta z rezervy), %LTHR podle Friela (85/90/95/100 %). Pod Z1 je „Z0“.
- Tep na hranici patří do vyšší zóny a interval mezi dvěma vzorky se dělí napůl mezi jejich zóny; mezery nad 30 s jsou pauza. Takhle počítaný čas v zónách sedí s hodnotami, které Garmin ukládá do FIT, do ±60 s na zónu (test na reálných souborech).
- Když nastavení pro daný den chybí, použijí se zóny z hodinek (uložené ve FIT).

## Analytika v detailu aktivity
- Počítá se při zobrazení z plných streamů stejnou funkcí, která plní `activity_metrics` (viz Metriky a přehled).
- TRIMP podle Banistera (výchozí koeficient pro muže 1,92), hrTSS = TRIMP / TRIMP hodiny na LTHR × 100, efficiency factor, aerobní decoupling a cardiac drift z poloviny času (pauzy > 30 s a stání < 0,5 m/s se nepočítají).
- Nejlepší úseky: 400 m, 1 km, 5 km, 10 km (dvoubodové okno nad kumulativní vzdáleností s interpolací cíle) a nejlepší 5/20 min rychlosti a tepu.
- Zotavení tepu: pokles tepu 60 s po konci každého kola.
- GAP: Minettiho křivka energetického výdeje běhu ve svahu (2002), sklon z výšky na úseku ≥ 30 m.

## Kalendář a plán (fáze 4)
- `/calendar` načítá události z `GET /api/calendar?start&end` (běží jako přihlášený uživatel, RLS). Aktivity se řadí na místní den podle uloženého UTC offsetu (`lib/calendar/dates.ts`).
- `planned_workouts.sport` používá stejné klíče jako ruční typ aktivity (`ACTIVITY_TYPES`: running, strength, rucking…; `karate` zůstává jen kvůli starším aktivitám). Aktivita se na tento klíč převede přes `activityCategory()` (ruční typ, jinak sport z hodinek). Na tomhle společném slovníku stojí párování plánu se skutečností.
- Plán: obrys v barvě sportu (přetahovatelný), odjeté: plná barva (klik otevře detail). Stav plánu: ✔ splněno, ◐ částečně, ✖ vynecháno.
- Import plánu: server action `importPlan` přečte .xlsx (list „Plan“, jinak první) nebo .csv (`;` i `,`), `mapImportRows` ověří řádky (datum ISO, `7.12.2026` i Excel číslo; český název sportu; minuty i `1:30`) a vrátí náhled s chybami podle čísla řádku. Potvrzení pošle stejný soubor znovu a vloží jen nové řádky; stejné datum + název se přeskočí, takže opakovaný import nic nezdvojí.
- `planned_workouts.structure` = `{ text, steps }`, kde `steps` je pole kroků (`warmup`/`steady`/`interval`/`recovery`/`cooldown` s `duration_s`/`distance_m`/`zone`, nebo `repeat` s `count` a vnořenými kroky). Když se zápis nedá rozparsovat, `steps` je `null` a zůstane jen text.
- **Párování** (`lib/plan/pairing.ts`): aktivita se spáruje s plánem ve stejný místní den a se stejným sportem (nebo příbuzným: běh ↔ trail, rucking ↔ turistika ↔ chůze, kolo ↔ MTB); při shodě vyhraje delší aktivita. Automaticky se páruje jen jednou za položku: při importu aktivity (FIT i Garmin sync) a při vytvoření, importu nebo přesunu plánu. Existující vazby se nepřepisují, takže ruční volba v detailu tréninku (jiný plán / bez plánu) vydrží.
- **Stav plánu** se nepočítá do DB, odvozuje se při čtení: spárováno a ≥ 80 % plánované vzdálenosti (jinak trvání) → ✔ splněno, méně → ◐ částečně, nic a den už minul → ✖ vynecháno. Uložený stav jiný než `planned` bere jako ruční přepis.

## Směny z pracovního kalendáře (9. 12. 2026)
- Zdroj: „Tajná adresa ve formátu iCal“ z Google Kalendáře, kterou si uživatel vloží v Profilu. Žádné přihlašování přes Google (OAuth) ani nová závislost: server adresu stáhne a přečte vlastním čtečkou iCal (`lib/work-calendar/ics.ts`: VEVENT, časová pásma přes `Intl`, opakování RRULE DAILY/WEEKLY/MONTHLY/YEARLY s INTERVAL/COUNT/UNTIL/BYDAY, EXDATE, přesunuté a zrušené výskyty přes RECURRENCE-ID, STATUS:CANCELLED).
- Aktuálnost: kalendář se čte při každém otevření Kalendáře, tréninku z kalendáře a stránky Dnes; stažený soubor se znovu použije nejvýš 2 minuty (`fetch` s `next.revalidate`, `REFRESH_S`). Změna směny se tak projeví sama, nic se nesynchronizuje ani neukládá.
- Bezpečnost: server stahuje jen z `https://calendar.google.com/calendar/ical/….ics` (`lib/work-calendar/url.ts`), takže nejde podstrčit jinou adresu. Adresa je v DB zašifrovaná, do prohlížeče nejde, Profil ukáže jen ID kalendáře. Když Google neodpoví nebo adresa nefunguje, kalendář tréninků se načte bez směn.
- Zobrazení: v kalendáři šedá položka s ikonou kufříku jako první v dni (`shiftEvent`, `eventOrder="order,title"`), noční směna je u dne začátku s „(do dalšího dne)“, dovolená přes více dní jako jeden pruh. Na stránce tréninku a v briefingu Dnes (dnes i zítra) řádek `components/calendar/shift-line.tsx`. Trenér je vidí ve sdíleném kalendáři, jen když je zapnuté `show_to_coach`.

## Metriky a přehled (fáze 5)
- `activity_metrics` drží souhrn na aktivitu (čas v zónách Z0–Z5, TRIMP, hrTSS, EF, decoupling, drift, `settings_id`). Počítá se stejnou funkcí jako detail tréninku (`lib/analytics/metrics.ts`): zóny a fyziologie z verze nastavení platné v den tréninku, jinak z hodinek.
- Nový trénink si metriky spočítá při importu (streams má v paměti). Starší dopočítá cron po 3 kusech za běh, nebo tlačítko v Nastavení („Dopočítat chybějící“, „Přepočítat vše“ po změně zón, dávky po 15).
- **Přehled** (`/performance`, sdíleně `/s/<token>`): `loadOverview` načte aktivity za 91 dní + 42 dní rozběhu s vnořeným `activity_metrics` a plán na aktuální týden, `buildOverview` (čistá funkce, testy) z toho spočítá týden vs. plán, CTL/ATL/TSB, objemy po týdnech podle sportu, rozložení intenzity a trend EF.
- **CTL/ATL/TSB** (`lib/analytics/fitness.ts`): exponenciální průměr denního hrTSS, CTL 42 dní, ATL 7 dní, TSB = včerejší CTL − ATL. Aktivity bez tepu mají zátěž 0 (přehled ukáže jejich počet).
- **Intenzita**: čas v Z1–Z2 / Z3 / Z4–Z5 za 28 dní (Z0 se nepočítá). Grafy řad kreslí uPlot, sloupce a pruhy jsou čisté CSS, takže Recharts zatím není potřeba.

## Ranní check-in
- Tabulka `daily_checkins` (jeden řádek na den, `date` je PK): šest odpovědí 1–5 tak, jak je Jakub zadal (spánek, nálada, motivace: 5 = nejlíp; únava, svalová bolest, stres: 5 = nejhůř), volitelně `sleep_hours`, `resting_hr`, `weight_kg`, `note` a `pains jsonb` = `[{ region, tissue, intensity, note? }]`. RLS jako ostatní tabulky; sdílený pohled čte přes service role a nic nezapisuje. Migrace `20261201010000_daily_checkins.sql`.
- Části těla (`lib/checkin/body.ts`): klíč `knee_r`, `achilles_l`, `head`…, české názvy se skloňují podle rodu („Pravé koleno“, „Levá Achillova šlacha“). Tvary postavy jsou ručně kreslené SVG cesty (`components/checkin/body-paths.ts`), párové části se kreslí jednou a zrcadlí kolem osy. Zepředu je vlevo na obrázku pravá strana sportovce, zezadu levá (popisky P/L).
- **Skóre se neukládá**, počítá se při zobrazení (`lib/checkin/score.ts`, unit testy), takže úprava vzorce platí pro celou historii:
  - pocity = vážený průměr šesti odpovědí převedených na 0–1 (spánek a únava 22 %, svalová bolest 18 %, stres 14 %, nálada a motivace 12 %) × 100, inspirace Hooperův index;
  - minus bolest: nejhorší místo `intenzita × 2 × koeficient tkáně` (sval 1, šlacha a kloub 1,4, kost 1,6; max. 20) + 1,5 za každé další místo (max. 4);
  - minus krátký spánek (< 7 h −2, < 6 h −5, < 5 h −8) a klidový tep nad vlastním průměrem z předchozích 28 dní (+4 −3, +7 −6, +10 −10; průměr až od 3 hodnot). Klidový tep z check-inu má přednost, chybějící dny (i bez check-inu) doplní hodinky;
  - z hodinek: HRV za noc proti Garminovu týdennímu průměru (< 90 % −3, < 80 % −6, < 70 % −10) a Body Battery na denním maximu (< 55 −2, < 40 −5, < 25 −8). Bez dat z hodinek se nic neodečítá.
- Osobní průměr skóre = předchozích 28 dní (až od 5 check-inů), den se nikdy neporovnává sám se sebou. Upozornění: skóre ≥ 12 bodů pod průměrem, 3 dny po sobě ≥ 7 pod průměrem, červená bez průměru, bolest šlachy/kloubu/kosti ≥ 5/10 nebo jakákoli ≥ 7/10, klidový tep ≥ +7, spánek < 6 h, HRV ≥ 20 % pod týdenním průměrem, Body Battery < 25.
- Kalendář: check-in jde do stejného feedu jako background event (`display: "background"`), CSS ho zmenší na tečku se skóre. Seznamový pohled background eventy nekreslí, proto `useCheckinDots` doplní tečku do hlavičky dne. Hook schválně nepoužívá React state: překreslení kalendáře by znovu načetlo feed. Zdroj událostí je proto i `useMemo`.
- Graf „Připravenost a zátěž“ je čisté SVG (body = skóre, sloupce = denní hrTSS z `activity_metrics`), bez nové závislosti.

## Zdravotní data z Garminu
- Cesty endpointů jsou z oficiálního klienta Garminu (github.com/garmin/connect-personal-api-python, `client.py`): `sleep-service/sleep/dailySleep?date`, `sleep-service/sleep/dailySleepSummariesByDate`, `usersummary-service/v2/dailysummaries`, `wellness-service/wellness/dailyHeartRate?date`, `hrv-service/hrv/{date}` a `hrv-service/hrv/daily/{od}/{do}`, `wellness-service/wellness/bodyBattery/reports/daily`, `usersummary-service/stats/stress/daily/{od}/{do}`, `weight-service/weight/range/{od}/{do}?includeAll=true`.
- Formát odpovědí oficiálně popsaný není. Názvy polí se proto vzaly ze skutečných odpovědí (jednorázová sonda, log `[garmin-health-shape]`, 2026-12-01). Mapování je v `lib/garmin/health.ts` (`parseHealthRange`, unit testy): spánek ze `dailySleepSummariesByDate` (délka, fáze, skóre `sleepScores.overall.value`, začátek a konec, dech), HRV z `hrv/daily` (`lastNightAvg`, `weeklyAvg`, `status`), klidový tep, Body Battery (`maxValue`, `chargedValue`) a průměrný stres z `dailysummaries`, váha z `previousDateWeight` (gramy). Garmin dává za „bez dat“ záporná čísla nebo nulu, to se ukládá jako null.
- Spánek patří ke dni, kdy skončil (Garminův `calendarDate`), tedy k ránu check-inu.
- Ukládání (`lib/garmin/health-db.ts`): upsert podle data, po týdnech (4 volání na týden). Hodinový cron po aktivitách stáhne včerejšek a dnešek; chyba zdravotních dat sync aktivit nezastaví. Nastavení → „Stáhnout 28 dní“ dotáhne historii. Když ještě neběžela migrace s novými sloupci, uloží se aspoň základní sloupce.
- Check-in: nový check-in se předvyplní spánkem (h:mm), klidovým tepem, váhou a odpovědí „Spánek“ podle skóre spánku (90+ = 5, 80+ = 4, 60+ = 3, 40+ = 2). Uložený check-in se nepřepisuje. Nad formulářem je karta „Z hodinek“ (`components/checkin/watch-strip.tsx`). HRV, Body Battery a klidový tep z hodinek vstupují do skóre připravenosti (viz výše).

## Týdenní souhrn e-mailem (7. 12. 2026)
- **Spouštění:** GitHub Actions `.github/workflows/weekly-summary.yml` v pondělí 05:07 UTC (6:07 v zimě, 7:07 v létě) zavolá `POST /api/cron/weekly-summary` s `CRON_SECRET`, stejně jako Garmin sync. Ruční spuštění v záložce Actions umí parametr `week` (libovolný den týdne).
- **Data:** `lib/weekly/queries.ts` načte týden (pondělí–neděle) přes klienta jen pro čtení omezeného na jednoho uživatele (`scopeToUser(..., { readOnly: true })`). Výpočty jsou čisté funkce v `lib/weekly/build.ts` (s testy), které skládají hotové kousky: `planStatus`, `fitnessSeries`, `intensityDistribution`, `weeklyStrength`, `e1rm`, `readinessSeries`/`readinessAlerts`, `mobilityWeek`.
- **Obsah:** týden v číslech proti minulému (tréninky, čas, km běhu, rucking km a kg·km, převýšení), plán vs. realita (vynechané), zátěž (CTL/ATL/TSB, změna fitness, polarizace, nejdelší běh s decouplingem), síla (tonáž, série, top 3 cviky podle e1RM), připravenost (průměr, upozornění, klidový tep, HRV), mobilita X/5, komentáře trenéra, plán na příští týden.
- **Vzhled:** `lib/weekly/email.ts`, HTML e-mail v barvách tmavého tématu. E-mailoví klienti neznají CSS proměnné ani `oklch`, proto jsou tokeny z `app/globals.css` převedené na hex (`EMAIL_THEME`) a vše je inline v tabulkách. Veškerý text od uživatele se escapuje.
- **Náhled:** Profil → „Týdenní souhrn e-mailem“ otevře `/api/weekly-summary/preview` (přihlášený uživatel, RLS), nic se neposílá.
- **Odesílání:** Resend REST API (`lib/email/resend.ts`) přes `fetch`, bez SDK. Ověřeno v dokumentaci 2026-12-07: `POST https://api.resend.com/emails`, `Authorization: Bearer`, hlavička `Idempotency-Key` (24 h) brání dvojímu odeslání při opakovaném spuštění. Free: 3 000 e-mailů/měsíc, 100/den.
- **Konfigurace (Vercel env):** `RESEND_API_KEY`, `WEEKLY_SUMMARY_USER_ID` (Auth id příjemce, e-mail se vezme z jeho účtu), volitelně `WEEKLY_SUMMARY_FROM` (výchozí `Talon <onboarding@resend.dev>`; vlastní odesílatel potřebuje ověřenou doménu v Resendu). Bez klíče nebo uživatele route vrátí `skipped`. Žádná tabulka, schéma se neměnilo.
- **Později:** souhrn pro trenéra, adresu si nastaví na své trenérské stránce (to už bude potřebovat tabulku).

## Programy (fáze 8)
- **Zdroj pravdy je .xlsx** podle `docs/PROGRAM-DATA-SCHEMA.md`. `readXlsxSheets` (`lib/sheet/xlsx.ts`) přečte všechny listy i s čísly řádků v Excelu, `parseProgram` (`lib/programs/parse.ts`) je převede na typovaná data a ověří: povinné listy a sloupce, výčtové hodnoty, formát ID, unikátnost, všechny reference mezi listy, právě 5 alternativ pro cviky z bloků `main`/`accessory`/`gpp` a data týdnů a jednotek proti `start_date`. Chyba ukazuje list a řádek. Řádek s chybou se dál nekontroluje, takže jedna chyba nevyvolá lavinu dalších. Listy začínající `_` se ignorují. Seznam sloupců je na jednom místě v `lib/programs/schema.ts`.
- **Tabulky** (migrace `20261202000000_programs.sql`): `programs` (id = `program_id` z Meta, `active_version_id`), `program_versions` (jeden import = jedna verze, starší zůstávají) a pro každý list jedna tabulka s klíčem `(version_id, <id z listu>)`: `program_phases`, `program_weeks`, `program_sessions`, `program_session_items` (`order` → `item_order`), `program_exercises`, `program_exercise_alternatives` (`when` → `when_text`), `program_tests`, `program_gates`, `program_sources`. Prefix `program_` brání kolizi s obecnými názvy (`tests`, `sources`).
- **Záznamy nepatří k verzi plánu:** `workout_logs` (instance jednotky: program, session_id, datum, volitelně `planned_workout_id` a `activity_id`) a `set_logs` (série: plánovaný i skutečný cvik, opakování, kg nebo text, RIR), `test_results`, `gate_status` (historie splnění bran). Na plán ukazují textovými ID, takže nový import historii nesmaže.
- **Kalendář:** `planned_workouts` dostane `program_version_id` + `program_session_id` a `source = 'program'`. Při aktivaci verze se budoucí nespárované jednotky staré verze nahradí jednotkami nové; párování s Garminem zůstává beze změny.
- **Import** (`/programs`, server action `importProgram`): krok „Zkontrolovat“ vrátí chyby, varování a souhrn (`summarizeProgram`), „Uložit“ pošle stejný soubor znovu a `saveProgramVersion` (`lib/programs/db.ts`) zapíše novou verzi po dávkách 500 řádků a nastaví ji jako aktivní. Když se zápis nepovede, rozepsaná verze se smaže (kaskádou zmizí i její řádky).
- **Tréninkový režim** (`/programs/[id]/session/[sid]`, `components/programs/workout-mode.tsx`): data skládá `loadSessionView` (`lib/programs/session-db.ts`) z aktivní verze. Bloky a supersérie seskupuje `groupItems`, předvyplnění kg/opakování/RIR z textu plánu dělá `planDefaults` (`lib/programs/workout.ts`, unit testy). Každé odškrtnutí série se hned uloží (`logSet` → `set_logs`, první série založí `workout_logs`), takže rozpracovaná jednotka přežije zamčení telefonu. Pauza běží podle času konce (správně i po zamčení), na konci pípne a zavibruje; u supersérie až po posledním cviku kola. Výměna cviku jde jen do `exercise_id_actual`. Varovné signály kolene ukončí jednotku a zapíšou se do `workout_logs.note` (bez nového sloupce). Brána vyšší než splněná (`gate_status`, G0 platí vždy) ukáže varování. Obrazovka se drží rozsvícená přes Wake Lock API, kde ho prohlížeč má.
- **Program jako online dokument** (`/programs/[id]`, `components/programs/program-document.tsx`): `loadProgramDocument` načte celou aktivní verzi po stránkách po 1000 řádcích (limit PostgREST), `structureDocument` ji složí do fáze → týdny → jednotky → položky a knihovny podle kategorií (unit test na reálném programu). PDF tlačítko není (Jakub chce všechno online). Klepnutí: prvky s `data-explain` zachytí `ExplainLayer` (`explain-layer.tsx`, jeden listener pro celou stránku) a otevřou spodní panel. Cvik a brána ukážou kopii karty, která už na stránce je (knihovna, brány), takže se data neposílají dvakrát; opakování, zátěž, tempo, pauza, blok, supersérie, strana, štítek důkazů, typ týdne a jednotky mají vysvětlení z `lib/programs/glossary.ts` (unit testy). Bez JavaScriptu odkaz aspoň skočí na kartu. Tiskové CSS v `globals.css` zůstalo pro případný tisk z prohlížeče.
- **Cviky programu** (`/exercises/program`, `components/programs/exercise-library.tsx`): `loadLibrary` (`lib/programs/library-db.ts`) vezme aktivní program, cviky s alternativami, štítky důkazů z položek jednotek a zapsané série. Filtr (kategorie, vybavení, štítek, fulltext bez diakritiky) je čistá funkce `filterExercises` (`lib/programs/library.ts`, unit testy) a běží v prohlížeči.
- **Progrese a testy** (`/programs/[id]/progress`, `components/programs/progress-view.tsx`): `loadProgress` (`lib/programs/progress-db.ts`). Analytika v `lib/programs/progress.ts` (unit testy): `e1rm` (Epley, jen 1–12 opakování), `exerciseProgress` (nejlepší e1RM, objem a max kg za den), `weekCompliance` / `complianceByWeek` (jednotky a série proti plánu, mikrobloky mobility se nepočítají, zastavená jednotka se počítá jako odcvičená), `targetReached` (nejvyšší dosažený cíl C1–C4 podle směru `better`). Grafy jsou ruční SVG (`line-chart.tsx`), cíle jako čárkované čáry, jedna osa. Zápis výsledku testu a splnění brány jsou server actions s kontrolou vlastníka.
- **Sdílený pohled** (`/s/[token]/program`, `/s/[token]/program/progress`): stejné komponenty s klientem `requireShare` (jen čtení), bez odkazů do tréninkového režimu a bez formulářů.

## Knihovna cviků (fáze 9a)
- **Tabulka** `exercises` (migrace `20261203000000_exercises.sql`): jedna tabulka pro všechny cviky. `owner_id IS NULL` = základní knihovna (jen čtení), jinak cvik uživatele; `visibility` `private`/`public`; `forked_from` = z čeho vznikla kopie (počítadlo kopií pro komunitu ve fázi 11). Seznamy (svaly, vybavení, kroky…) jsou `text[]`.
- **Víc uživatelů od začátku:** RLS porovnává `owner_id` s `auth.uid()` (ne `is_owner()`), takže otevření registrací tuhle tabulku nezmění. Číst jde základní, vlastní a veřejné; zapisovat jen vlastní.
- **Slovníky** (`lib/exercises/vocab.ts`): klíče anglicky v DB, popisky česky v UI. Databáze kontroluje jen délky, takže nový sval nebo pomůcka nepotřebuje migraci.
- **Základní knihovna** (`lib/exercises/seed-data.ts`): 76 cviků s vlastními českými popisy (žádný převzatý obsah). `npm run seed:exercises` z nich vygeneruje `supabase/seed/exercises.sql` (upsert podle `slug`, jde spustit opakovaně); test hlídá, že SQL odpovídá datům a že každý cvik projde stejnou validací jako editor.
- **UI:** `/exercises` (hledání bez diakritiky i v českých názvech svalů a vybavení, filtry vzor/sval/vybavení/zdroj, `lib/exercises/filter.ts`), `/exercises/[id]` (detail, kopírovat do mých, upravit, smazat), `/exercises/new`, `/exercises/[id]/edit`. Validace `validateExercise` (`lib/exercises/validate.ts`) je čistá funkce s unit testy; formulář se odesílá ručně, aby React 19 po chybě nevymazal vyplněná pole.

## Tréninkové jednotky (fáze 9b)
- **Tabulka** `session_templates` (migrace `20261203010000_session_templates.sql`): název, typ, poznámka, délka, viditelnost, `forked_from` a **cviky jako jedno pole `items` (jsonb)**. Jednotka se vždy načítá a ukládá celá, takže jeden řádek = jedno atomické uložení bez přečíslovávání pořadí. Tvar položky hlídá `validateSession` (`lib/sessions/validate.ts`, unit testy), databáze jen to, že jde o pole do 60 prvků. Název cviku se do položky kopíruje, takže jednotka dává smysl i po smazání cviku.
- **Supersérie:** položka má jen příznak `superset` (spojit s předchozí). Označení A, B1, B2 počítá `labelItems` (`lib/sessions/model.ts`), takže se při přesunech nemusí nic přepisovat.
- **RLS** jako u cviků: číst vlastní a veřejné, zapisovat jen vlastní. Duplikát vlastní jednotky se nepočítá jako komunitní kopie (`forked_from` jen u cizích).
- **UI:** `/sessions` (seznam), `/sessions/new` a `/sessions/[id]/edit` (`components/sessions/session-editor.tsx`, výběr cviku v bottom sheetu s hledáním bez diakritiky), `/sessions/[id]` (detail, duplikovat, smazat).
- **Kalendář** (migrace `20261203020000_session_runs.sql`): „Vložit do kalendáře“ vytvoří `planned_workouts` se `source = 'template'` a **kopií** cviků v `session_items` (`session_template_id` jen pamatuje původ). Úprava v `/sessions/planned/[pid]/edit` mění jen ten den. Dialog v kalendáři u takového plánu odkazuje na stránku jednotky.
- **Odcvičení** (`components/sessions/session-run.tsx`, `/sessions/[id]/run` a `/sessions/planned/[pid]/run`): `workout_logs` už nemusí patřit programu (`program_id`/`session_id` volitelné); záznam jednotky si ukládá kopii plánu (`title`, `items`) a odkaz na šablonu nebo plán. Série jdou do `set_logs` s `exercise_id_actual` = uuid cviku (u textových položek `text:<název>`). Ukládání sérií běží za sebou (fronta promise), aby dvě rychlá odškrtnutí nezaložila dva záznamy. Plán čte server, klientovi se nevěří.
- **„Minule“ a progrese** (`lib/sessions/run.ts`, unit testy): `lastPerformance` vezme všechny série posledního tréninku daného cviku, `suggestLoad` dělá dvojitou progresi (když všechny série dosáhly horní hranice opakování se stejnou zátěží → +2,5 kg, jinak stejná zátěž). Předvyplnění: zapsané dnes → číslo z plánu → návrh z minula.
