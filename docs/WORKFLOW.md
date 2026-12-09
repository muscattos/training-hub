# Talon – jak na projektu pracovat (harness)

Krátký návod pro Jakuba: co napsat Claudovi a co se děje automaticky.

## Co napsat
| Chci… | Napiš | Co se stane |
|---|---|---|
| nový krok / funkci | `/krok <úkol>` | průzkum (agenti Explore) → plán → implementace → 3 kontroloři → docs → PR |
| změnit databázi | `/migrace <co>` | Claude se nejdřív zeptá; pak migrace s RLS a granty + SQL do odpovědi |
| novou stránku | `/stranka <sekce, co dělá>` | route, navigace, loading, docs |
| zkontrolovat změnu | `/kontrola` | agenti bezpečnost, logika, testy paralelně |
| srovnat dokumentaci | `/docs-sync` | ROADMAP, STRUCTURE, ARCHITECTURE… podle kódu |
| vědět, co chybí do vydání | `/vydani` | projde `docs/RELEASE.md` proti kódu |

Drobnosti (oprava textu, barvy) piš normálně, bez skillu: šetří to limit.

## Co hlídá automatika
- **Hooky Claude Code** (`.claude/settings.json`, skripty v `.claude/hooks/`):
  - nedovolí upravit `.env`, `.env.local` (tajemství) ani migraci, která už je na `main`;
  - když Claude končí a má rozpracovaný TypeScript, spustí `npm run typecheck` a testy k změněným souborům; při chybě pokračuje opravou;
  - v novém cloudovém kontejneru nainstaluje závislosti (`npm ci`).
- **CI** (`.github/workflows/ci.yml`): testy, typy, lint, build na každém PR.
- **Hlídání cronu** (`.github/workflows/cron-alert.yml`): když přestane fungovat Garmin sync nebo týdenní e-mail, založí se GitHub issue a přijde ti e-mail; po opravě se samo zavře.
- **Stav databáze** v Profilu: ukáže, které SQL migrace ještě nejsou spuštěné.
- **Dependabot** (`.github/dependabot.yml`): jednou měsíčně sloučené PR s aktualizacemi (velké verze ne, ty se dělají jako samostatný krok).
- **PR šablona**: každý PR má „Jak to vyzkoušet na mobilu“ a „SQL ke spuštění“.

## Kde je co
- Pravidla pro Clauda: `CLAUDE.md` (+ `AGENTS.md` pro Next.js 16). Tentýž text patří do Instructions v Claude projektu, když se změní.
- Produkt a vzhled: `PRODUCT.md`, `DESIGN.md`. Mapa kódu: `docs/STRUCTURE.md`. Architektura a schéma: `docs/ARCHITECTURE.md`.
- Co dál: `docs/ROADMAP.md`. Co chybí do vydání: `docs/RELEASE.md`.

## Co musí Jakub udělat ručně
- Spustit SQL migrace v Supabase → SQL Editor (kód funguje i bez nich, může počkat).
- Nastavit tajemství ve Vercelu / GitHub Secrets (nikdy nepatří do gitu).
- Zkontrolovat preview URL na mobilu, když chce.
