# Training Hub – roadmapa

Každá fáze končí **funkční nasazenou verzí**. Hotové body zaškrtávej `[x]`.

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
- [ ] Přepočet všech aktivit po změně zón
- **Hotovo, když:** hodnoty zhruba sedí s Garmin Connect (čas v zónách ±1 min) a testy procházejí.

## Fáze 3 – Automatický Garmin sync
- [x] Jakub vygeneruje Personal API token (connect.garmin.com → nastavení → Personal API token)
- [x] Klient podle **oficiální** dokumentace, stahování nových aktivit a FIT souborů (auth datových volání ověří první test)
- [x] Tlačítko „Synchronizovat teď“ + `sync_log`
- [x] Plánovaný sync každou hodinu přes GitHub Actions (`CRON_SECRET` v GitHubu i Vercelu)
- [x] Backfill historie: Nastavení → „Stáhnout historii od…“ (API filtruje podle `startDate`, 10 aktivit na kliknutí)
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
- [ ] Health data v přehledu a ve sdíleném pohledu (trend HRV, klidového tepu a spánku)
- [x] Komentáře k tréninkům (chat Jakub ↔ trenér přes sdílený odkaz, ikonka s počtem v seznamech a kalendáři)
- [x] Ranní check-in: posuvníky, nálada smajlíky, mapa bolesti na postavě, skóre připravenosti se semaforem, 7denní trend a upozornění, tečka v kalendáři
- [ ] Týdenní souhrn e-mailem (plán vs. realita, zátěž, check-in, komentáře)
- [ ] Účet pro trenéra: úpravy plánu
- [ ] Export týdenního reportu (PDF), propojení s KNOWLEDGE
- [ ] Moduly pro silový trénink a karate (RPE, objem, typ jednotky)

## Fáze 7 – Vizuál a interaktivita
- [x] Tmavé sportovní téma (výchozí) s přepínačem světlé/tmavé, navigace s ikonami, spodní lišta na mobilu, dlaždice s ikonami
- [x] Detail tréninku: klik na kolo zvýrazní úsek, výběr v grafu ukáže průměry úseku, klik na mapu posune kurzor, mapa podle tepových zón, vypínání grafů
- [x] Přehled a aktivity: rozpad a proklik týdne u objemu (do kalendáře), přepínač období zátěže 30/90/180 dní, hledání, filtry a řazení aktivit
