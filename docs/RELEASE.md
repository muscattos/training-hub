# Talon – vydání

**Cíl (rozhodnuto 9. 12. 2026):** nejdřív **uzavřená beta přes pozvánky** (kamarádi), veřejné spuštění až potom.
Body se ověřují proti kódu skillem `/vydani`. Hotové odškrtni s odkazem na PR.

## Už splněno (audit 9. 12. 2026)
- RLS na všech tabulkách, `anon` bez přístupu, explicitní granty.
- Sdílený odkaz: token se ověřuje při každém zápisu, trenér mění jen běhy `manual`/`excel`, limit komentářů, `noindex` na `/s/…`.
- Ořez GPS 300 m na serveru, Garmin klíče šifrované (AES-256-GCM), žádná tajemství v gitu.
- Registrace jen přes pozvánku, cron routy chrání `CRON_SECRET`.
- CI (testy, typy, lint, build) na každém PR, chybové stránky, PWA manifest.

## A. Uzavřená beta
- [x] **Zapomenuté heslo**: e-mail Supabase kamarádům nedojde, proto jednorázový odkaz od vlastníka v Profilu (#65).
- [x] **Bezpečnostní hlavičky**: HSTS, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, bezpečná část CSP (#65). Plné CSP se skripty (nonce) později.
- [ ] **Vlastní `GARMIN_KEY_SECRET`** ve Vercelu. Kód je připravený (#65): staré klíče se dál přečtou a Garmin klíče se samy přešifrují. Zbývá nastavit proměnnou (Production) a znovu nasadit. Adresa pracovního kalendáře se čte starým klíčem dál, při rotaci Supabase klíče by ji bylo třeba zadat znovu.
- [x] **Smazat schéma `backup_20261204`**: Jakub spustil `drop schema` 9. 12. 2026.
- [x] **Žádné syrové chyby DB v UI** u registrace a kalendáře (#65). Další server actions v Profilu ještě občas ukazují `error.message`, projít postupně.
- [x] **Hlídání cronu**: workflow `cron-alert.yml` otevře GitHub issue (přijde e-mail), když Garmin sync selže 2× po sobě nebo selže týdenní e-mail, a po úspěchu ho zavře. Monitoring chyb v samotné aplikaci (Sentry apod.) zatím ne: Vercel runtime logy stačí pro betu.
- [x] **URL v cron workflowech** přes repo proměnnou `APP_URL`, výchozí `talon-training.vercel.app`. Stará adresa po přejmenování zmizela a hodinový Garmin sync od 8. 12. dopoledne padal (opraveno #66).
- [x] **Přehled migrací**: Profil → Stav databáze (jen vlastník) ukáže u každé migrace, jestli běžela (`lib/db-status/`). Test hlídá, že každá nová migrace má kontrolu. Záloha před riskantní migrací: kopie tabulek do zvláštního schématu (vzor v `20261204000000_multi_user.sql`), po ověření ji smazat.

## B. Veřejné spuštění
- [ ] Zásady ochrany osobních údajů, podmínky, souhlas se zpracováním zdravotních dat (GDPR čl. 9), seznam zpracovatelů (Supabase Irsko, Vercel, Garmin, Resend).
- [ ] Smazání účtu (auth uživatel, soubory ve Storage, sdílené odkazy) a export dat.
- [ ] Garmin Starter program místo Personal API klíčů (Personal API je jen pro vlastní data).
- [ ] `programs.id` unikátní pro každého uživatele (změna schématu).
- [ ] Rate limiting přihlášení, registrace a sdílených odkazů.
- [ ] Týdenní e-mail: přihlášení/odhlášení pro každého uživatele (teď jeden natvrdo).
- [ ] Doména (talon.fit), `robots.ts`, Open Graph náhledy.
- [ ] Komunita (fáze 11): publikování a hlášení obsahu, pokud bude ve v1.

## C. Kvalita a portfolio
- [ ] Anonymizovaný/syntetický FIT soubor v repu, aby testy parseru běžely i v CI (teď se přeskočí).
- [ ] Testy DB/queries vrstvy, Garmin sync, importu a `lib/share/resolve.ts`.
- [ ] README pro portfolio, LICENSE.
- [x] `.env.example` doplněné o `GARMIN_KEY_SECRET` a `SUPABASE_SERVICE_ROLE_KEY`.
- [x] Rozpory v dokumentaci (práva sdíleného odkazu, stav ROADMAP).
