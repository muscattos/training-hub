---
name: krok
description: Celý postup jednoho kroku vývoje Talonu se subagenty (průzkum, plán, implementace, kontrola, dokumentace). Použij, když Jakub napíše /krok <úkol>.
argument-hint: <úkol>
disable-model-invocation: true
---
Úkol: $ARGUMENTS

Jakub tímto výslovně povoluje subagenty (nástroj Agent). Postupuj takto:

1. **Průzkum (paralelně, agent Explore).** Než cokoli napíšeš, pusť najednou 1–3 agenty Explore, každý s jednou otázkou (např. „kde vzniká X“, „co volá Y“, „které tabulky a RLS politiky se toho týkají“). Ať vrátí jen cesty, čísla řádků a závěr v max. 15 řádcích. Co zvládneš jedním čtením (`docs/STRUCTURE.md`, jeden soubor), přečti sám.
2. **Plán (agent Plan, jen u většího kroku).** Předej mu výsledky průzkumu. Ať navrhne malé funkční kroky podle CLAUDE.md, dotčené soubory a rizika (RLS, sdílený odkaz, změna schématu, nové závislosti). **Mění-li plán DB schéma nebo přidává závislost, zastav se a zeptej se Jakuba.**
3. **Implementace.** Nezávislé části (UI × testy, kód × docs) dej max. 3 paralelním agentům general-purpose, každému jiné soubory (izolace `worktree` v cloudu není povolená, takže se soubory nesmí překrývat). Závislé části dělej sám postupně. Schéma piš přes skill `/migrace`, novou stránku přes `/stranka`.
4. **Kontrola.** Spusť skill `/kontrola` (paralelně agenti `security-reviewer`, `logic-reviewer`, `test-reviewer`). Nálezy oprav a znovu spusť jen to, co selhalo.
5. **Dokumentace.** Spusť skill `/docs-sync`.

Pravidla pro zadání subagentů:
- Zadání je samostatné (subagent nevidí konverzaci): cíl, cesty, pravidla z CLAUDE.md, která se ho týkají, a přesný formát odpovědi.
- Chci krátký výstup: závěr, změněné soubory, otevřené otázky. Žádné opakování kódu.
- Nepouštěj subagenta na věc na jedno čtení nebo jednu úpravu. Šetři limit.
- Tvrzení subagentů ověř v souboru, než je použiješ.

Na konci napiš česky: co je hotové, kolik subagentů běželo a k čemu, jak to vyzkoušet v prohlížeči (na mobilu) a další krok podle `docs/ROADMAP.md`. Pokud je potřeba spustit SQL, přilož ho a napiš, že může počkat (kód funguje i bez něj).
