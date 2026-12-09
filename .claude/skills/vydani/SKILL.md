---
name: vydani
description: Projde připravenost Talonu k vydání podle docs/RELEASE.md, ověří body v kódu a navrhne další krok. Použij, když se Jakub ptá, co chybí do vydání, nebo před pozváním nových uživatelů.
---
1. Přečti `docs/RELEASE.md` (cíl: nejdřív uzavřená beta přes pozvánky, pak veřejné spuštění).
2. U každého neodškrtnutého bodu ověř stav v kódu (grep/čtení, případně 1–2 agenti Explore pro širší otázky). Hotové body odškrtni s odkazem na soubor nebo PR.
3. Spusť `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, pokud se od posledního běhu změnil kód.
4. Odpověz česky: kolik bodů beta/veřejné verze zbývá, 3 nejdůležitější další kroky a co z toho musí Jakub udělat sám (SQL, env proměnné ve Vercelu, nastavení Supabase).
