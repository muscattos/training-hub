# Product

<!-- impeccable:product-schema 1 -->

> Written by `/impeccable init` on 8 Dec 2026 from `CLAUDE.md` and `docs/SPEC.md` without an interview (the owner asked not to be asked). Facts marked *(inferred)* come from repository evidence and are not confirmed.

## Platform

web

## Users
- **Owner (Jakub):** PE student and future S&C coach preparing full-time for army selection. Uses the app daily, mostly on a phone: morning check-in, today's plan, logging strength/mobility sessions in the gym, uploading or syncing Garmin runs and rucks. Also plans and imports on a laptop.
- **Coach (Jakub's uncle):** experienced endurance coach who writes the running plan. Opens a read-only share link (`/s/<token>`), usually on a phone *(SPEC says the link must work on a phone)*, to check overview, calendar, any workout in detail, program progress and health trends, and to leave comments. A link with edit right (`share_links.can_edit_plan`) also lets the coach add, move, edit, delete and import runs in the calendar.
- **Members:** friends invited by code, same features over their own data.

## Product Purpose
A personal training dashboard for Garmin Fenix 6X Pro + HRM-Pro Plus data, built so everything (upload, edits, plan, Excel import, strength program) is managed on the web. Success: the coach can follow and comment on Jakub's preparation from a link, and Jakub can run his day (readiness → plan → workout → analysis) without touching files or databases.

## Positioning
One place that joins the coach's running plan, the Projekt 102 strength/mobility program, rucking metrics (load, % body weight, kg·km, Pandolf) and morning readiness, with heart-rate analytics (zones by date, TRIMP, hrTSS, decoupling, EF) checked against Garmin Connect.

## Operating Context
- Phone in the gym between sets (one hand, sweaty, short glances, screen kept awake during a workout); phone on the go for the coach; laptop for planning and imports. Installable as a PWA, offline screen in Czech.
- Garmin Personal API sync every hour, FIT upload as fallback, Excel/CSV plan import with preview, program `.xlsx` import.

## Capabilities and Constraints
- Stack: Next.js 16 (App Router, `proxy.ts`), Supabase (RLS on every table), Tailwind 4, shadcn/ui, FullCalendar, Vercel. Free tiers only, no paid services.
- UI text is Czech; code and commits are English.
- Shared view is read-only except adding a comment (author always „Trenér“) and, with a link that has `share_links.can_edit_plan`, adding/editing/moving/deleting/importing runs in the calendar (only `planned_workouts` with source `manual`/`excel`; the server checks the token on every write); GPS start/end trimmed by a privacy zone.
- Activities without GPS (gym, mobility) must work as well as runs, just without a map. Running power only when present in the FIT file.
- Default theme is dark and sporty, with a light/dark switch.

## Brand Commitments
- Name: Talon. Czech, direct, practical voice; domain terms (TRIMP, hrTSS, CTL/ATL/TSB, RIR, e1RM) are kept because both users are coaches.

## Evidence on Hand
- Real data: Jakub's own Garmin activities and FIT fixtures in `fixtures/`, program files `fixtures/program-template.xlsx`, `fixtures/program-102-v2.1.xlsx`.
- No testimonials, users beyond the owner/coach/friends, or public claims. Do not invent any.

## Product Principles
1. The day comes first: open the app → know readiness and what to train → train it.
2. The coach must be able to read everything on a phone without help.
3. Numbers are the product: precise, comparable, honest about missing data.
4. Fewer clicks, nothing lost: in-progress workouts survive a locked phone.
5. Works the same with or without GPS.

## Accessibility & Inclusion
*(inferred)* No formal standard set; aim for WCAG 2.1 AA on contrast, keyboard use and labelled controls, and touch targets usable with one hand in the gym.
