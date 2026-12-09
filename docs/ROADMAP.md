# Talon – roadmapa

Každá fáze končí **funkční nasazenou verzí**. Hotové body zaškrtávej `[x]`.

> **Stav k 9. 12. 2026:** na `main` je 58 PR (#1–#58), poslední #58. Body níže jsou ověřené proti kódu (soubory, routy, testy), ne podle čísla fáze. Otevřené body a priority jsou v sekci [Backlog](#backlog-priority).

## Fáze 0 – Základ (1 večer)
- [x] Next.js + TS + Tailwind + shadcn/ui, GitHub repozitář
- [x] Supabase projekt, první migrace (tabulky z ARCHITECTURE.md), RLS
- [x] Přihlášení ownera (heslo, záložně magic link), chráněné routy, instalace na plochu (PWA)
- [x] Nasazení na Vercel, env proměnné
- **Hotovo, když:** se Jakub přihlásí na produkční URL a uvidí prázdný dashboard.

## Fáze 1 – FIT upload a detail tréninku (jádro)
- [x] Upload FIT (drag & drop, víc souborů najednou) → Storage → dekódování → `activities`, `laps`, streams
- [x] Deduplikace
- [x] Seznam aktivit
- [x] Detail: hlavička, mapa (obarvená podle tepu), synchronizované grafy tep/tempo/výška/kadence, tabulka kol
- [x] Běžecká dynamika (pokud je v datech), aktivity bez GPS
- **Hotovo, když:** po nahrání reálného běhu s HRM-Pro Plus i karate tréninku bez GPS se oba zobrazí správně.

## Fáze 1b – Rucking a ruční typ aktivity
- [x] Ruční typ aktivity (rucking, karate, …) nad sportem z hodinek
- [x] Zátěž, tělesná váha, terén a volné vlastnosti u aktivity
- [x] Odvozené metriky: kg·km, % tělesné váhy, energie podle Pandolfa (unit testy)

## Fáze 2 – Tepové zóny a analytika
- [x] Nastavení fyziologie a verzované zóny (+ čas v zónách v detailu, ověřeno proti Garminu ±60 s)
- [x] Time in zones, TRIMP, hrTSS, decoupling, EF, cardiac drift, zotavení tepu, best efforts, GAP
- [x] Unit testy (Vitest) na všechny výpočty
- [x] Přepočet všech aktivit po změně zón (Profil → „Přepočítat vše“)
- **Hotovo, když:** hodnoty zhruba sedí s Garmin Connect (čas v zónách ±1 min) a testy procházejí.

## Fáze 3 – Automatický Garmin sync
- [x] Jakub vygeneruje Personal API token (connect.garmin.com → nastavení → Personal API token)
- [x] Klient podle **oficiální** dokumentace, stahování nových aktivit a FIT souborů (auth datových volání ověří první test)
- [x] Tlačítko „Synchronizovat teď“ + `sync_log`
- [x] Plánovaný sync každou hodinu přes GitHub Actions (`CRON_SECRET` v GitHubu i Vercelu)
- [x] Backfill historie: Nastavení → „Stáhnout historii od…“ (API filtruje podle `startDate`, 10 aktivit na kliknutí)
- [x] Srozumitelná chyba a opakování při HTTP 500 od Garminu (#42)
- [x] Vlastní klíč jde vložit i když je klíč ve Vercel env, hláška místo pádu na náhledu (#43)
- [x] Všechna volání Garminu přes relay `/api/cron/garmin-relay` v `iad1`, protože Garmin z `dub1` vrací HTTP 500 (#44, `lib/garmin/relay.ts`); sync funguje od 6. 12. 2026
- **Hotovo, když:** trénink se po synchronizaci hodinek s telefonem do hodiny sám objeví v dashboardu.

## Fáze 4 – Kalendář a plán
- [x] FullCalendar: měsíc, týden a seznam (na mobilu), odjeté i plánované tréninky
- [x] CRUD plánu přímo v kalendáři, drag & drop
- [x] Struktura tréninku (kroky, opakování, cílové zóny) – textový zápis `WU 15' Z1-2; 6×(800m Z4 / 2' Z1); CD 10'`
- [x] Import z Excelu/CSV s náhledem + šablona ke stažení
- [x] Párování plán ↔ realita, stavy splnění, porovnání vedle sebe
- **Hotovo, když:** strýcův plán z Excelu se importuje a odjeté tréninky se k němu samy spárují.

## Fáze 5 – Přehled a sdílení pro strýce
- [x] Přehledová stránka (týden vs. plán, CTL/ATL/TSB, objemy, polarizace, poslední tréninky, trendy)
- [x] Sdílecí odkaz `/s/<token>`: jen čtení, privacy zóna, možnost zrušit
- [x] Ladění pro mobil
- **Hotovo, když:** strýc otevře odkaz na telefonu a projde si přehled, kalendář i detail tréninku.

## Fáze 6 – Rozšíření (podle chuti)
- [x] Health data z hodinek (spánek s fázemi a skóre, klidový tep, HRV, Body Battery, stres, váha) do `daily_health` a předvyplnění check-inu
- [x] HRV a Body Battery jako vstup skóre připravenosti (a klidový tep z hodinek do průměru)
- [x] Health data v přehledu a ve sdíleném pohledu (trend HRV, klidového tepu a spánku) → Výkon → Zdraví
- [x] Komentáře k tréninkům (chat Jakub ↔ trenér přes sdílený odkaz, ikonka s počtem v seznamech a kalendáři)
- [x] Ranní check-in: posuvníky, nálada smajlíky, mapa bolesti na postavě, skóre připravenosti se semaforem, 7denní trend a upozornění, tečka v kalendáři
- [x] Týdenní souhrn e-mailem každé pondělí (týden v číslech, plán vs. realita, zátěž, síla, připravenost a mobilita, komentáře trenéra, příští týden), HTML v barvách tmavého tématu, Resend, náhled v Profilu; zatím jen vlastníkovi (`WEEKLY_SUMMARY_USER_ID`)
- [ ] Týdenní souhrn i pro trenéra (adresu si nastaví na své trenérské stránce)
- [x] Trenér upravuje plán: odkaz s právem úprav (Profil → Sdílení), v kalendáři přidá, upraví, přesune a smaže běhy a importuje Excel; program a vlastní jednotky jen čte (migrace `20261207000000_share_link_plan_edit.sql`)
- [x] ~~Export týdenního reportu (PDF), propojení s KNOWLEDGE~~ nedělá se, nahradil ho týdenní souhrn e-mailem
- [x] ~~Moduly pro silový trénink a karate~~ Silový trénink pokrývají fáze 8 a 9 (programy, jednotky, Výkon → Síla); karate Jakub od 4. 12. 2026 netrénuje, cílem je výběr do armády

## Fáze 7 – Vizuál a interaktivita
- [x] Tmavé sportovní téma (výchozí) s přepínačem světlé/tmavé, navigace s ikonami, spodní lišta na mobilu, dlaždice s ikonami
- [x] Detail tréninku: klik na kolo zvýrazní úsek, výběr v grafu ukáže průměry úseku, klik na mapu posune kurzor, mapa podle tepových zón, vypínání grafů
- [x] Přehled a aktivity: rozpad a proklik týdne u objemu (do kalendáře), přepínač období zátěže 30/90/180 dní, hledání, filtry a řazení aktivit

## Fáze 8 – Programy (silový plán Projektu 102)
Specifikace v [`PROGRAMS.md`](PROGRAMS.md), datový kontrakt v [`PROGRAM-DATA-SCHEMA.md`](PROGRAM-DATA-SCHEMA.md), vzorové soubory `fixtures/program-template.xlsx` a `fixtures/program-102-v2.1.xlsx`. (Specifikace mluví o „Fázi 7“, ta už je obsazená vizuálem, proto Fáze 8.)

**8a – Import a validace**
- [x] Čtení všech listů .xlsx s čísly řádků, parser a validace podle schématu (`lib/programs`), unit testy na obou xlsx a na rozbitých variantách
- [x] DB migrace `20261202000000_programs.sql` (Jakub spustí v SQL Editoru)
- [x] Stránka Programy → Import: nahrát .xlsx, seznam chyb (list + řádek) a varování, náhled (fáze, týdny, počty), uložit jako novou verzi
- [x] Seznam verzí programu, přepnutí aktivní verze

**8b – Tréninkový režim jednotky (mobil)**
- [x] Dnešní jednotka podle data: `/programs/today` a „Tento týden“ na stránce Programy
- [x] `/programs/[id]/session/[sid]`: bloky, supersérie spojené, série se zaškrtávátkem a zápisem zátěže/opakování/RIR (předvyplněno plánem)
- [x] Odpočet pauzy po odškrtnutí série (±15 s, zvuk a vibrace)
- [x] Detail cviku (co, k čemu, provedení, chyby, koleno, video) a „Vyměnit“ s 5 alternativami (výměna jen do záznamu)
- [x] Štítek důkazů, varování brány kolene, varovné signály kolene zastaví jednotku, uložení do `workout_logs` / `set_logs`, rozpracovaná jednotka přežije zamčení telefonu

**8c – Program jako online dokument**
- [x] `/programs/[id]`: úvod, fáze, brány, týdny, jednotky, knihovna; obsah vlevo, akcentové barvy aplikace
- [x] ~~Tiskové CSS a „Stáhnout PDF“~~ Jakub PDF nechce: celý program je online jako jedna stránka, klepnutí na cvik, opakování, zátěž, tempo, pauzu, blok nebo štítek otevře vysvětlení (tiskové CSS zůstává jen pro tisk z prohlížeče)

**8d – Napojení a vyhodnocení**
- [x] Jednotky programu v kalendáři jako `planned_workouts` (source `program`), párování s Garminem jako dosud (přenese se při uložení nebo aktivaci verze; spárované jednotky staré verze zůstanou)
- [x] Knihovna cviků `/exercises` (filtr kategorie, vybavení, štítek, fulltext)
- [x] Progrese cviku (e1RM, objem) a plnění plánu za týden
- [x] Testy (zápis výsledku, graf proti C1–C4) a stav bran G0–G3
- [x] Sdílený pohled pro strýce: program, plnění a testy (jen čtení)
- **Hotovo, když:** `program-template.xlsx` se naimportuje bez chyb, rozbitý soubor ukáže chyby s listem a řádkem, na telefonu jde odcvičit celá jednotka bez horizontálního scrollu a online dokument programu obsahuje všechny týdny a celou knihovnu.

## Fáze 9 – Knihovna cviků a editor jednotek
Plán z 3. 12. 2026: cviky a jednotky jsou od začátku víceuživatelské (vlastník + viditelnost), aby je fáze 10 nemusela předělávat.

**9a – Knihovna cviků**
- [x] Tabulka `exercises` (vlastník, soukromý/veřejný, kopie), RLS podle `auth.uid()`
- [x] Základní knihovna 76 cviků s vlastními českými popisy, seed SQL generovaný z kódu
- [x] `/exercises`: hledání a filtry (vzor, sval, vybavení, základní/moje), detail cviku
- [x] Přidat, upravit, smazat vlastní cvik; zkopírovat základní cvik do svých a upravit
- [ ] Volitelně: import free-exercise-db (volné dílo, anglicky, s obrázky)

**9b – Editor tréninkových jednotek**
- [x] Šablony jednotek (`/sessions`): vytvořit, upravit, duplikovat, smazat; výběr cviku z knihovny nebo volný text, pořadí, supersérie (A, B1, B2), série/opakování/zátěž/pauza/tempo/poznámka, odhad délky
- [x] Navigace „Trénink“ se záložkami Jednotky a Cviky
- [x] Vložení do kalendáře jako kopie (úprava jedné středy nemění šablonu), stránka jednotky v kalendáři s úpravou jen pro ten den
- [x] Odcvičení na mobilu (z jednotky „Odcvičit teď“ nebo z kalendáře): odškrtávání sérií, pauza se zvukem, „minule“ a návrh +2,5 kg (dvojitá progrese), poznámka; kalendář se po dokončení označí jako odcvičený

## Fáze 9c – Přehledná navigace
Návrh z 3. 12. 2026: méně samostatných záložek, související věci pohromadě. Mapa v [`STRUCTURE.md`](STRUCTURE.md).
- [x] 5 sekcí místo 7: Dnes, Kalendář, Trénink (Programy · Jednotky · Cviky), Výkon (Přehled · Aktivity), Profil; navigace z jednoho souboru `lib/navigation.ts`, stránky po sekcích v route groups
- [x] Stránka Dnes: připravenost, plán na dnes ze všech zdrojů s „Odcvičit“, zítřek, komentáře trenéra, poslední tréninky, nahrání FIT
- [x] Výkon → Síla (tonáž po týdnech, všechny cviky z programu i vlastních jednotek s odhadem 1RM a trendem za 4 týdny) a Zdraví (90denní trend připravenosti, HRV, klidového tepu, spánku, Body Battery, váhy), i ve sdíleném pohledu (bez váhy)
- [x] Společné díly odcvičení pro jednotky programu i vlastní jednotky (`components/workout`, `lib/workout`): pauza, průběh, nezhasínání obrazovky; „minule“ a návrh +2,5 kg teď i v jednotkách programu

## Fáze 10 – Účty pro další lidi
- [x] `user_id` na všech tabulkách a RLS podle `auth.uid()` (migrace se zálohou do schématu `backup_20261204`), indexy začínající `user_id`
- [x] Registrace heslem s pozvánkovým kódem (bez potvrzovacího e-mailu, vestavěný SMTP Supabase posílá jen členům týmu); pozvánky vytváří vlastník v Profilu
- [x] Uvítání po registraci (tepovky, zóny), data přes nahrání FIT
- [x] Vlastní Garmin pro každého: klíč Personal API vložený v Profilu (šifrovaně), hodinová synchronizace všech propojených
- [ ] Až bude veřejné: Garmin Starter program (přihlášení přes Garmin místo klíče)
- [x] Jméno v Profilu (u komentářů a pro trenéra místo napevno „Jakub“)
- [ ] Později: `programs.id` je zatím společné pro všechny (dva lidé nemůžou mít program se stejným `program_id`)

## Fáze 10b – Mobilita z Projektu 102
Návrh ze 4. 12. 2026: mobilita je už celá v programu (mikrobloky A/B/C, hlavní mobilní jednotka, testy M0–M4 L/P, zdroje R161–R165). Aplikace ji jen měří a vede, nový plán nevymýšlí.
- [x] Testy na obě strany: `test_results.side` (migrace `20261204020000_test_result_sides.sql`), zápis L a P zvlášť, pozná se podle „L/P“ v protokolu testu
- [x] Graf L a P v jednom, rozdíl stran proti limitu z protokolu (≤10 %, kotník ≤1 cm), červeně nad limitem; i ve sdíleném pohledu
- [x] Odpočet výdrží v obou tréninkových režimech: „60s“, „2 min/strana“ → levá, 5 s přepnutí, pravá, zvuk, série se odškrtne sama
- [x] Dnes → „Mobilita tento týden“: dny se strečinkem proti cíli 5 dní (pravidlo programu, R164)

## Fáze 10c – Učesání tréninků, kalendáře a grafů
Požadavek ze 7. 12. 2026: méně klikání, nic se neztratí, grafy pro trenéra.
- [x] Klik na trénink v kalendáři otevře samotný trénink (`/calendar/<id>`): cviky nebo popis, „Odcvičit“, co bylo odcvičeno, spárovaná aktivita z hodinek; přesun, úprava a smazání jsou pod tlačítkem „Plánování“
- [x] Průběžné ukládání při odcvičení: rozepsaná kila, opakování, RIR a poznámka se drží v prohlížeči (návrat po popisu cviku, zamknutý telefon), opravená série se uloží sama; popis cviku se otevře v panelu bez odchodu ze stránky; série programu se ukládají postupně (dvě rychlá odškrtnutí už nezaloží dva zápisy)
- [x] Jednotky z tréninkového plánu v Trénink → Jednotky, každá jen jednou: odcvičit teď, vložit do kalendáře, uložit do mých a upravit
- [x] Párování s hodinkami: „Odcvičit teď“ vloží jednotku do dnešního kalendáře, takže se aktivita z hodinek spáruje; detail aktivity ukazuje „Odcvičeno“ (série, kila, objem), i ve sdíleném pohledu
- [x] Pásmo v grafech aktivity: dvě hodnoty (nebo tepové zóny Z1–Z5), zelený pruh, odchylky červeně, % času pod / v / nad pásmem pro celý trénink i vybraný úsek; funguje i pro trenéra (nic se neukládá do databáze)
- [x] Grafické opravy: kroužek připravenosti (ořezaná záře, neviditelná dráha), hlavička kalendáře na mobilu, import programu sbalený

## Fáze 10d – Lepší stránka Dnes
Požadavek ze 7. 12. 2026 (po offline ukládání #50–#53).
- [x] Plán na dnes ukazuje stav odcvičení: rozcvičená jednotka má „Pokračovat“, dokončená „Zobrazit“ a počítá se jako splněná i bez záznamu z hodinek
- [x] Karta „Tento týden“: Po–Ne s tečkami plánů podle stavu (splněno, částečně, vynecháno, rozcvičeno) a tréninky navíc, klepnutí na den otevře kalendář; splněno z plánu, běh km proti plánu, rucking km a kg·km, čas tréninku

## Fáze 10e – Dotažený vzhled na telefonu a tabletu
Požadavek z 8. 12. 2026: aplikace má působit hotově a dobře fungovat na telefonu (390 px) i tabletu (820 px), bez změny chování a dat. Postup obrazovku po obrazovce (audit rozložení a typografie, přístupnost, telefon/tablet), na konci kontrola podle Web Interface Guidelines. Design skills jsou v `.claude/skills`, kontext produktu v `PRODUCT.md`.
- [x] Dnes: seznam tréninků na telefonu bez ořezaného času (datum pod názvem místo vlastního sloupce, platí i pro Aktivity a sdílený pohled), české názvy všech sportů z hodinek (žádné `crossCountrySkiing`), „Čas tréninku“ bez „0×“
- [x] Vizuální overhaul a přejmenování na **Talon** (8. 12. 2026): logo (dráp, `components/layout/talon-mark.tsx`, ikony a offline obrazovka), barvy olivový grafit + jantar s ověřenými zónami Z1–Z5 a barvami sportů (`lib/design/palette.ts`, tokeny v `app/globals.css`), písmo Barlow / Barlow Condensed s tabulkovými číslicemi, ostré rohy se zkoseným rohem karet, nová navigace, dlaždice čísel, kalendář, e-mail. Design manuál v `DESIGN.md` a veřejně na `/design` (ukázka Dnes na telefonu a tabletu, detail tréninku na počítači, vše s ukázkovými daty)
- [x] Kalendář a stránka tréninku v kalendáři: vzhled FullCalendaru v jazyce Talonu (ostré rohy, kondenzované nadpisy, tabulkové číslice dní), dialogy plánu pojmenované pro čtečky obrazovky, výběrová a textová pole jako ostatní vstupy
- [x] Výkon: Přehled, Aktivity, detail aktivity, Síla, Zdraví: tabulky se na telefonu posouvají do strany místo přetékání, 2px mezery mezi segmenty grafů, čárové grafy v barvě série (ne v akcentu), tonáž v barvě posilovny, nadpis detailu menší na telefonu, hlavičky tabulek jako popisky v kapitálkách
- [x] Trénink: Programy, Jednotky, Cviky, formuláře, odcvičení: pole sérií 44 px pro posilovnu, odcvičená série zeleně, editor jednotky na telefonu ve dvou sloupcích, sjednocená výběrová a textová pole (16 px písmo, iPhone nezoomuje), časovače a lišty nad spodní navigací i s výřezem displeje, spodní panel pojmenovaný pro čtečky
- [x] Profil, sdílený pohled, přihlášení: odkaz „Přeskočit na obsah“, tabulka synchronizací posuvná, chybová a 404 stránka ve stylu Talonu
- [x] Kontrola podle Web Interface Guidelines: `touch-action: manipulation`, `overscroll-behavior: contain` u dialogů, `translate="no"` u značky, žádné `transition-all`, žádný text menší než 11 px; ukázky obrazovek s vymyšlenými daty na `/design/today`, `/design/prehled`, `/design/kalendar`, `/design/sila`, `/design/zdravi`


## Fáze 10f – UI overhaul: pocit prostředí
Požadavek z 8. 12. 2026: nejen barvy, ale i pocit aplikace. Směr: klidný ranní briefing a přesný přístroj. Za 3 vteřiny vím, jestli jsem připravený a co dnes, a jedním klepnutím začnu.
- [x] Dnes jako briefing: jeden hlavní blok (připravenost + úkol na dnes + zítra, `components/today/briefing.tsx`), pod ním plochý týden jako pravítko se stopou mobility a odečty, „Od trenéra“ a poslední tréninky jako sekce s linkou místo hromádky stejných karet (`components/layout/section.tsx`, `page-header.tsx`)
- [x] Připravenost jako lineární stupnice s ryskami a ručičkou místo kroužku (`components/checkin/readiness-scale.tsx`), skóre jako velký přístrojový odečet
- [x] Žádné textové glyfy jako ikony: stavy plánu kreslené ikony (`components/today/status-mark.tsx`, v kalendáři maskované SVG podle třídy `th-plan-*`), sport jako čtvereček v barvě sportu, žádné barevné pruhy po straně boxů (supersérie čárkovaně ohraničené)
- [x] Pohyb jen jako zpráva o stavu: stisk tlačítka 3% stlačení, odezva v dolní navigaci, zacvaknutí odcvičené série (220 ms) s krátkou vibrací na Androidu, odpočet pauzy jako velké číslice s vybíjející se linkou; vše vypnuté při „omezit pohyb“
- [x] Jednotný nadpis stránek (`page-title`), načítací kostra Dnes ve tvaru nové stránky, mobilita v plánu česky („Mobilita“)

## Fáze 10g – Směny z pracovního kalendáře
Požadavek z 9. 12. 2026: u tréninku vždy vidět aktuální směnu z pracovního Google kalendáře, i když se směny mění.
- [x] Profil → Pracovní kalendář: vložení tajné adresy iCal (ověří se a uloží zašifrovaně), přepínač „Trenér vidí směny“, odpojení (migrace `20261209000000_work_calendars.sql`)
- [x] Směny v kalendáři (první v dni, šedě s kufříkem), u tréninku z kalendáře a na stránce Dnes (dnes i zítra); čtou se živě z Googlu, změna se projeví do 2 minut
- [x] Vlastní čtečka iCal s testy (časová pásma a letní čas, noční směny, opakování, výjimky, zrušené výskyty)

## Fáze 11 – Komunita
- [ ] Zveřejnit cvik nebo jednotku, procházet veřejné, „Kopírovat do mých“ s počítadlem, oblíbené, řazení podle oblíbenosti
- [ ] Nahlášení nevhodného obsahu

## Backlog (priority)
Seřazeno podle přínosu pro přípravu na výběr (stav 7. 12. 2026). Karate se už neřeší.
- ~~Týdenní e-mailový souhrn~~ hotovo 7. 12. 2026 (#48), chodí Jakubovi každé pondělí. Souhrn pro trenéra si Jakub dodělá později sám, zatím se neřeší.
- ~~Silový plán, strečink a mobilita v plánu~~ nejsou potřeba jako samostatné moduly: síla, mobilita i flexibilita jsou součástí Projektu 102 (jednotky `strength`, `mobility`, `mobility-micro`, bloky `mobility` a `cooldown`), který aplikace vede ve Fázích 8 a 10b.
- ~~CI na PR~~ hotovo (#47).

Zbývá:
0. **Vydání jako uzavřená beta** (rozhodnutí 9. 12. 2026): body v [`RELEASE.md`](RELEASE.md), sekce A. Harness pro další práci (`.claude/`, skills `/krok`, `/migrace`…) je popsaný v [`WORKFLOW.md`](WORKFLOW.md).
1. ~~Účet pro trenéra: úpravy plánu~~ hotovo 7. 12. 2026 jako odkaz s právem úprav (bez vlastního účtu).
2. Menší: volitelný import free-exercise-db (9a), Garmin Starter program (10), Komunita (Fáze 11).

Odloženo (rozhodnutí Jakuba 7. 12. 2026):
- ~~Export týdenního reportu (PDF)~~ nedělá se, nahradil ho e-mailový souhrn.
- Rozšířené `README.md` pro portfolio: až bude aplikace hotová.
- `programs.id` unikátní jen v rámci uživatele (Fáze 10): zatím ne.
