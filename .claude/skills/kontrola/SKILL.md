---
name: kontrola
description: Spustí paralelně tři kontrolní agenty (bezpečnost, logika, testy) nad aktuální změnou Talonu a shrne nálezy. Použij po implementaci, před otevřením PR.
---
1. Zjisti rozsah: `git diff origin/main...HEAD --stat` a `git diff --stat`. Je-li změna jen v textech/docs, stačí `test-reviewer` (nebo nic) – šetři limit.
2. V jedné zprávě spusť paralelně agenty `security-reviewer`, `logic-reviewer` a `test-reviewer`. Každému napiš, co je cílem změny (1–2 věty), které oblasti se mění a že má odpovědět ve svém formátu.
3. Tvrzení ověř v souborech. Skutečné nálezy oprav sám; u nejistých se zeptej Jakuba.
4. Po opravách znovu spusť jen to, co selhalo (konkrétní test soubor, typecheck), ne celou kontrolu.
5. Shrň Jakubovi v 3–5 řádcích: co agenti našli, co je opravené, co zůstává.
