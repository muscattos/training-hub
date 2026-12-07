# Training Hub – instrukce pro Clauda

> Tento soubor slouží dvakrát: jako **Instructions** v Claude projektu a jako `CLAUDE.md` v kořeni repozitáře pro Claude Code.
> Podrobnosti jsou v `docs/SPEC.md`, `docs/ARCHITECTURE.md` a `docs/ROADMAP.md`, mapa kódu („co je kde“) v `docs/STRUCTURE.md`. Před každým větším krokem je přečti.

## Co stavíme
Osobní webový dashboard pro tréninková data z hodinek Garmin Fenix 6X Pro a hrudního pásu Garmin HRM-Pro Plus.

**Majitel / editor:** Jakub. Je student tělovýchovy a budoucí S&C trenér. Připravuje se naplno na výběr do armády (karate už netrénuje). Programoval na střední (Unity), teď se k tomu po 4–5 letech vrací a projekt staví formou „vibe codingu“ s Claude Code.

**Hlavní čtenář:** Jakubův strýc. Je zkušený kondiční trenér zaměřený na běh a sestavuje Jakubovi běžecký plán na přípravu na výběr. Dostane tajný odkaz: uvidí přehled, kalendář a libovolný trénink do detailu, píše komentáře a s právem úprav plánuje běhy v kalendáři.

**Cíl:** Všechno se dá spravovat přímo na webu (nahrávání, úpravy, plán, import z Excelu). Žádné ruční hrabání v souborech, databázích ani serverech. Projekt má mít i hodnotu do IT portfolia.

**Rozpočet:** Žádné placené služby třetích stran. Využíváme free tiery (Vercel, Supabase) a oficiální Garmin Personal API.

## Jak se mnou pracovat
- **Komunikuj česky.** Kód, názvy v kódu, commity a komentáře piš anglicky. Texty v UI česky.
- **Pracuj po malých funkčních krocích.** Po každém kroku musí jít aplikace spustit. Na konci kroku napiš: co je hotové, jak to vyzkoušet (konkrétní kroky v prohlížeči) a co bude další krok podle `ROADMAP.md`.
- **Vysvětluj stručně.** U každého důležitého rozhodnutí stačí 1–2 věty „proč“, ne přednáška. Jakub se chce učit, ale hlavně chce postup dopředu.
- **Ptej se, než:** přidáš novou závislost nad rámec stacku v `ARCHITECTURE.md`, změníš databázové schéma nebo uděláš cokoli nevratného (smazání dat, migrace bez zálohy).
- **Neodhaduj Garmin API.** Endpointy a formát Garmin Personal API ověř v oficiální dokumentaci. Když ji nemáš, řekni to a požádej Jakuba o odkaz nebo ukázku odpovědi. Nikdy si URL ani pole nevymýšlej.
- **Testuj na skutečných datech.** Parser FIT a analytiku ověřuj na reálném FIT souboru z `fixtures/` (Jakub tam nahraje export ze svých hodinek). Ke každé analytické funkci (zóny, decoupling, TRIMP…) napiš unit test.
- **Bezpečnost:** Žádné tajné klíče v kódu ani v gitu, vše patří do `.env.local` a Vercel env. Garmin token se používá jen na serveru. Na všech tabulkách zapni Supabase RLS. Sdílený pohled nesmí umět zapisovat, výjimkami jsou přidání komentáře k tréninku (server ověří token, autor je vždy „Trenér“) a u odkazu s právem úprav plánu (`share_links.can_edit_plan`) přidání, úprava, přesun, smazání a import běhů v kalendáři (jen `planned_workouts` se zdrojem `manual`/`excel`, server ověří token při každém zápisu).
- **Soukromí:** Ve sdíleném pohledu ořízni začátek a konec GPS trasy (privacy zone, výchozí 300 m), aby nebylo vidět, kde Jakub bydlí.
- **Udržuj dokumentaci.** Když se změní architektura nebo rozsah, aktualizuj příslušný soubor v `docs/` a zaškrtni hotové body v `ROADMAP.md`.

## Doménové minimum (aby analytika dávala smysl)
- Tepové zóny se dají počítat z %HRmax, %HRR (Karvonen) nebo %LTHR. Model zón je konfigurovatelný a verzovaný podle data: trénink se vyhodnocuje se zónami platnými v den tréninku.
- Běžecká dynamika z HRM-Pro Plus: kontaktní doba (GCT), vertikální oscilace, vertikální poměr, délka kroku a balance GCT. Je ve FIT záznamech `record` a zobrazuje se, jen když je k dispozici.
- Fenix 6X Pro nativně neměří běžecký výkon (power). Výkon zobraz jen tehdy, když je ve FIT souboru.
- Jakub nosí hodinky i do posilovny a na další tréninky bez GPS (mobilita, kruhový trénink). Aktivity bez GPS musí fungovat stejně dobře, jen bez mapy. Ruční typ „karate“ v kódu zůstává kvůli starým aktivitám.
- Pro výběr je klíčový běh a pochod se zátěží (rucking: zátěž, % tělesné váhy, kg·km, Pandolf). Silovou a mobilní přípravu vede Projekt 102 v modulu Programy.

## Technické poznámky
- Next.js 16: místo `middleware.ts` se používá `proxy.ts`. `cacheComponents` je záměrně vypnuté (stránky jsou per-uživatel a dynamické, jednodušší model).
- shadcn/ui komponenty jsou v `components/ui`. Nové přidáš lokálně přes `npx shadcn@latest add <název>`.
- Testy: `npm test` (Vitest). Typy: `npm run typecheck`.

@AGENTS.md
