# Training Hub – produktová specifikace

## 1. Uživatelé a oprávnění
| Role | Kdo | Co může |
|---|---|---|
| **Owner** | Jakub (přihlášení přes Supabase Auth, e-mail + heslo, záložně magic link) | Vše: nahrávat, upravovat, mazat, plánovat, importovat, spravovat sdílení; navíc vytváří pozvánky pro další lidi |
| **Člen** (fáze 10) | Kamarád s pozvánkovým kódem (`/signup?code=…`) | Totéž co owner, ale jen nad vlastními daty (RLS podle `auth.uid()`); vlastní Garmin klíč v Profilu nebo nahrání FIT |
| **Viewer** | Strýc a kdokoli s odkazem | Číst: přehled, kalendář, detail tréninku. Zápis: **přidat komentář** k tréninku (podepíše se jako „Trenér“). Odkaz s **právem úprav plánu** (Jakub ho zapne v Profilu) navíc v kalendáři přidá, upraví, přesune a smaže běhy a naimportuje plán z Excelu; jednotky programu a Jakubovy vlastní jednotky zůstanou jen pro čtení. Bez přihlášení, přes tajný odkaz `/s/<token>` |
| *Coach (fáze 6)* | Strýc s vlastním účtem | Navíc úpravy plánu |

Sdílecí odkaz jde kdykoli zrušit a vygenerovat nový.

**Komentáře k tréninkům:** u každé aktivity je malý chat. Jakub píše z přihlášené části, trenér ze sdíleného odkazu; autor se nevybírá, určí ho server podle toho, odkud se píše. Komentáře jdou jen přidávat, mazat je může jen Jakub. V seznamu aktivit, v posledních trénincích na přehledu i v kalendáři je u tréninku ikonka s počtem komentářů.

## 2. Obrazovky

### 2.0 Dnes (`/`, jen owner)
Ranní obrazovka: připravenost z check-inu (nebo tlačítko „Vyplnit“), plán na dnes ze všech zdrojů (běh od trenéra, jednotka programu, vlastní jednotka) s tlačítkem „Odcvičit“ (rozcvičená jednotka „Pokračovat“, dokončená „Zobrazit“ a počítá se jako splněná i bez hodinek), náhled zítřka, „Tento týden“ (Po–Ne s tečkami plánů podle stavu a tréninky navíc, splněno z plánu, km běhu proti plánu, rucking km a kg·km, čas; klepnutí na den otevře kalendář), nové komentáře trenéra za 7 dní, poslední tréninky a nahrání FIT.

### 2.0b Výkon → Síla a Zdraví (`/performance/strength`, `/performance/health`, sdíleně `/s/<token>/strength|health`)
- **Síla:** tréninky, série a tonáž za 28 dní, tonáž po týdnech (12 týdnů) a seznam všech odcvičených cviků (z programu i vlastních jednotek) s posledním odhadem 1RM a změnou za 4 týdny; klepnutí otevře graf cviku.
- **Zdraví:** 90 dní připravenosti z check-inu a dat z hodinek (HRV, klidový tep, spánek, skóre spánku, Body Battery, váha), průměr 7 dní proti 28 dnům barevně podle toho, jestli je změna dobrá. Trenér váhu nevidí.

### 2.1 Přehled (`/performance` v sekci Výkon a `/s/<token>`)
- **Tento týden vs. plán:** objem (km, čas, převýšení), počet tréninků, splněno/nesplněno z plánu.
- **Zátěž:** graf Fitness / Únava / Forma (CTL / ATL / TSB) za posledních 90 dní a týdenní objemy za 12 týdnů (sloupce podle sportu).
- **Rozložení intenzity:** čas v tepových zónách za 4 týdny (polarizace: nízká / střední / vysoká).
- **Poslední tréninky:** 5 karet, každá s mini-mapou, sportem, časem, vzdáleností, průměrným tepem a zónovým pruhem.
- **Trendy (běh):** efficiency factor a aerobní decoupling dlouhých běhů, tempo při stejném tepu.
- *Volitelně (fáze 6):* klidový tep, HRV a spánek z Garmin Health dat.

### 2.2 Kalendář (`/calendar`)
- Pohled měsíc a týden. Každý den ukazuje **plánované** tréninky (obrys) a **odjeté** (plná barva podle sportu).
- Plán a skutečnost se párují automaticky (stejný den a sport) i ručně. Stav: ✔ splněno, ◐ částečně, ✖ vynecháno.
- Klik na odjetý trénink otevře detail (2.3). Klik na plánovaný otevře detail plánu s popisem, strukturou (rozcvičení, intervaly, výklus) a cílovými zónami. U spárovaného tréninku je vidět **plán vs. realita vedle sebe**.
- Owner může plán přidat, upravit, přetáhnout na jiný den nebo smazat přímo v kalendáři.
- **Import z Excelu:** tlačítko „Importovat plán“ (.xlsx nebo .csv) → náhled → potvrzení. K dispozici je i tlačítko „Stáhnout šablonu“.

**Šablona Excelu (list `Plan`):**
| Datum | Sport | Název | Popis | Trvání (min) | Vzdálenost (km) | Cílová zóna | Struktura | Poznámka |
|---|---|---|---|---|---|---|---|---|
| 2026-12-07 | Běh | Intervaly | 6×800 m, pauza 2 min klus | 60 | 10 | Z4 | WU 15' Z1-2; 6×(800m Z4 / 2' Z1); CD 10' | |

Sloupec *Struktura* má jednoduchou syntaxi, kterou parser převede na kroky. Když se ho nepodaří rozparsovat, uloží se jako text.

### 2.3 Detail tréninku (`/activity/[id]`)
1. **Hlavička:** sport, datum, název (editovatelný), souhrnné dlaždice: čas (celkový i v pohybu), vzdálenost, tempo/rychlost, převýšení ↑↓, průměrný a maximální tep, kadence, kalorie, Training Effect aerobní/anaerobní (pokud je ve FIT), TRIMP/hrTSS.
2. **Mapa:** trasa obarvená podle tepu, tempa nebo sklonu (přepínač), značky kol. Při najetí kurzorem na graf se ukáže bod na mapě. Na mapu se dá přepnout i u aktivit bez GPS (zobrazí se prázdný stav).
3. **Synchronizované grafy (sdílená osa času nebo vzdálenosti):** tep, tempo (s GAP, tedy tempem upraveným na sklon), převýšení, kadence. Volitelně běžecká dynamika: GCT, vertikální oscilace, délka kroku, balance GCT, vertikální poměr, teplota. Zoom výběrem úseku → statistiky výběru.
4. **Rozbor tepových zón:**
   - čas v zónách (sloupce + %) podle aktuálního modelu, s přepínačem modelu (%HRmax / %HRR / %LTHR),
   - **aerobní decoupling** (Pa:HR, první vs. druhá polovina) a **cardiac drift**,
   - **efficiency factor** (rychlost / tep),
   - **TRIMP (Banister)** a hrTSS,
   - **zotavení tepu**: pokles tepu za 60 s po každém intervalu nebo kole,
   - distribuce tepu (histogram) a tepová křivka v čase s vyznačenými zónami.
5. **Tabulka kol a intervalů:** automatická kola z hodinek a detekce intervalů. U každého kola: čas, vzdálenost, tempo, průměrný a maximální tep, kadence, převýšení, GCT.
6. **Nejlepší úseky:** 400 m, 1 km, 5 km a nejlepší 5/20 min podle tempa a tepu.
7. **Poznámky:** RPE (1–10), pocit, text a tagy. Editovatelné jen pro ownera.
8. **Plán vs. realita:** zobrazí se, když je trénink spárovaný s plánem.
9. **Akce (owner):** upravit, smazat, stáhnout původní FIT.

### 2.4 Seznam aktivit (`/activities`)
Tabulka s filtry (sport, datum, vzdálenost, tag) a fulltextem v názvu a poznámkách.

### 2.4b Ranní check-in (`/checkin`, jen owner)
Vyplnění do ~20 s, hlavně na mobilu.
- **Posuvníky 1–5:** spánek (kvalita), únava, svalová bolest, stres, motivace. Barva posuvníku jde od červené k zelené podle toho, jestli je odpověď dobrá. **Nálada:** 5 smajlíků.
- **Mapa bolesti:** postava zepředu a zezadu (na mobilu přepínač, na počítači vedle sebe) rozdělená na 26 částí, párové části zvlášť vlevo a vpravo. Klepnutí část obarví tmavě zeleně (čím silnější bolest, tím sytější) a otevře panel: typ (sval / šlacha / kloub / kost, předvybraný podle místa), intenzita 1–10 a nepovinný komentář. Víc míst najednou, každé jde upravit nebo odebrat.
- **Další údaje (nepovinné, sbalené):** hodiny spánku, klidový tep, ranní váha, poznámka.
- **Z hodinek:** když Garmin poslal data za daný den, nový check-in má předvyplněné hodiny spánku, klidový tep, váhu a posuvník spánku podle skóre spánku (vše jde přepsat). Karta „Z hodinek“ ukazuje spánek (délka, skóre, čas, fáze), klidový tep, HRV (noc, týdenní průměr, stav), Body Battery, průměrný stres a dech.
- **Skóre připravenosti 0–100** se počítá živě už při vyplňování. Kromě odpovědí započítá i HRV pod týdenním průměrem a nízkou Body Battery z hodinek. Semafor: ≥ 65 zelená „Připravený“, 45–64 oranžová „Opatrně“, < 45 červená „Spíš odpočinek“.
- **Po uložení:** skóre s rozpadem (pocity, bolest, spánek, tep), 7denní sloupce proti tvému průměru za 4 týdny, upozornění (výrazný pokles, 3 dny pod průměrem, bolest šlachy/kloubu/kosti od 5/10, zvýšený klidový tep, krátký spánek) a graf připravenosti proti denní zátěži (hrTSS) za 4 týdny.
- Šipkami jde doplnit nebo opravit i předchozí dny. Check-in jde smazat.
- **Dnes / Přehled:** karta „Připravenost“ (owner na stránce Dnes s tlačítkem „Vyplnit“, sdílený pohled jen čtení, bez váhy a poznámky).
- **Kalendář:** barevná tečka se skóre v rohu dne (v seznamu u data dne), i ve sdíleném pohledu. U ownera klik otevře check-in daného dne.

### 2.5 Nastavení (`/settings`, jen owner)
- Fyziologické údaje: HRmax, klidový tep, LTHR, prahové tempo. Zóny jsou **verzované podle data**.
- Garmin: stav připojení Personal API, čas poslední synchronizace, tlačítko „Synchronizovat teď“, backfill historie.
- **Nahrát FIT:** drag & drop více souborů najednou. Duplicity se rozpoznají podle Garmin ID nebo času startu.
- Sdílení: vygenerovat nebo zrušit odkaz, délka privacy zóny.

## 3. Zdroje dat
1. **Garmin Personal API (automaticky):** oficiální osobní klíč z Garmin Connect, pull. Vrací souhrny aktivit v JSON, celé .FIT soubory a Health data v JSON. Synchronizace běží automaticky (cron) a jde spustit i ručně.
2. **Ruční nahrání FIT (záložní a pro historii):** soubor exportovaný z Garmin Connect („Export Original“) nebo z hromadného exportu dat. Vždy funguje a obsahuje nejvíc metrik.
3. **Excel/CSV:** jen pro plán (planned workouts).
4. **Přímo v UI:** plán, poznámky, RPE, nastavení.

> Omezení: Personal API je jen pro čtení. Do hodinek ani do kalendáře Garmin Connect nic neposílá, takže plán se do hodinek nepropisuje. Garmin navíc může z API souborů odstraňovat některá nedokumentovaná pole (VO2max, doba zotavení). Pokud v API datech chybí, doplní je ruční upload původního FIT.

## 4. Nefunkční požadavky
- Musí fungovat na mobilu. Strýc se bude dívat hlavně z telefonu.
- Detail tréninku do 2 s. Časové řady se ve výchozím zobrazení zjednodušují (cca 1 bod/s → max. ~2000 bodů na graf), plné rozlišení se načte při zoomu.
- Vše v češtině, jednotky metrické, tempo v min/km.
- Zálohy: originální FIT soubory se vždy ukládají, takže všechna data jde kdykoli znovu přepočítat.
