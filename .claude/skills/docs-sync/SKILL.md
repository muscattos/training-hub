---
name: docs-sync
description: Srovná dokumentaci Talonu s kódem po změně (ROADMAP, STRUCTURE, ARCHITECTURE, SPEC, CLAUDE.md, README). Použij na konci každého kroku nebo když Jakub řekne „aktualizuj docs“.
---
1. Zjisti, co se změnilo: `git log --oneline origin/main..HEAD`, `git diff origin/main...HEAD --stat` a poslední číslo PR na main (`git log origin/main --oneline -1`).
2. Aktualizuj jen to, čeho se změna týká:
   - `docs/ROADMAP.md`: zaškrtni hotové body, uprav řádek „Stav k …“ (datum, počet a poslední PR), nové nápady do Backlogu.
   - `docs/STRUCTURE.md`: nové stránky, složky, důležité soubory.
   - `docs/ARCHITECTURE.md`: schéma, routy, integrace, env proměnné.
   - `docs/SPEC.md`: změna rozsahu nebo chování pro uživatele.
   - `docs/RELEASE.md`: odškrtni vyřešené body vydání.
   - `CLAUDE.md`: jen když se mění pravidla práce; `.env.example`: nové env proměnné.
3. Hlídej rozpory: jedna věc má být popsaná na jednom místě a ostatní soubory na něj odkazují. Typické: práva sdíleného odkazu, název aplikace (Talon), karate (už jen starší aktivity).
4. Docs piš česky, krátce, bez opakování kódu.
