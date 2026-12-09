---
name: stranka
description: Přidá novou stránku nebo podzáložku do Talonu podle struktury 5 sekcí (route group, navigace, loading/error, docs). Použij při přidávání stránky nebo záložky.
argument-hint: <sekce a co stránka dělá>
---
Nová stránka: $ARGUMENTS

Před psaním přečti `docs/STRUCTURE.md` a `lib/navigation.ts`. Nové sekce nepřidávej (navigace má 5 sekcí: Dnes, Kalendář, Trénink, Výkon, Profil); stránka patří jako podzáložka nebo detail do existující sekce. Pokud se nehodí nikam, zeptej se Jakuba.

Postup:
1. Route v route group sekce: `app/(owner)/(<sekce>)/<cesta>/page.tsx`. Next.js 16 se liší od tréninkových dat: nejdřív přečti příslušný návod v `node_modules/next/dist/docs/` (params jsou Promise, `proxy.ts` místo middleware).
2. Podzáložku přidej do `tabs` dané sekce v `lib/navigation.ts` (jediné místo navigace).
3. `loading.tsx` (skeleton) vedle stránky; chyby chytá `app/(owner)/error.tsx`.
4. Data: serverová funkce v `lib/<oblast>/queries.ts` (server-only), čistá logika v `lib/<oblast>/*.ts` s testem `*.test.ts` vedle. Komponenty do `components/<oblast>/`, shadcn/ui z `components/ui`.
5. UI texty česky, kód anglicky. Vzhled podle `DESIGN.md` (tokeny v `app/globals.css`, `lib/design/*`), mobil první (Jakub používá iPhone).
6. Má-li to vidět trenér: stránka i pod `app/s/[token]/…`, jen čtení, data přes `scopeToUser`, ořez GPS. Spusť `security-reviewer`.
7. Přidej řádek do `docs/STRUCTURE.md`.
