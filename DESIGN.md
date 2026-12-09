# Talon – design language

Talon is a training log for a hybrid athlete preparing for military selection: running, rucking, strength,
mobility and morning readiness, read by the athlete and by a coach. Personality: **sharp, precise, tactical,
calm**. Confidence comes from precision, not noise. No camouflage, skulls, neon gradients or emoji.

Live specimen with real components and synthetic data: **`/design`** (public route, `app/design/page.tsx`).
Product context: `PRODUCT.md`.

## Logo

- **Mark:** one geometric claw (flat base, curved hook), `components/layout/talon-mark.tsx`, path in
  `lib/brand.ts` (`TALON_MARK_PATH`, viewBox 32×32). Readable from 16 px. Fill is `currentColor`.
- **Wordmark:** "TALON" in Barlow Condensed 700, uppercase, letter-spacing 0.14em.
- **Lockup:** mark + wordmark, gap ≈ 0.3× mark height (`components/layout/brand.tsx`).
- **Versions:** dark (amber `#f6b84d` mark on night `#0e0f0b`), light (bronze `#9d6311` on stone),
  monochrome (`currentColor`, e.g. bone white on night). App icon: `lib/app-icon.tsx`.
- Clear space: at least half the mark height on every side. Never outline, stretch, rotate or put on a photo.

## Colour

Dark ("night") is the default theme; light ("daylight") is opt-in via the toggle. Olive graphite like anodised
kit, bone-white text, and **one accent: amber** (bronze in light). The accent marks actions and the current
selection only, never decoration.

| Token | Light (`:root`) | Dark (`[data-theme="dark"]`) | Use |
|---|---|---|---|
| `--background` | `oklch(0.972 0.004 100)` | `oklch(0.165 0.007 120)` ≈ `#0e0f0b` | page |
| `--card` | `oklch(0.995 0.002 100)` | `oklch(0.205 0.008 120)` ≈ `#171814` | cards, panels |
| `--popover` | `oklch(1 0 0)` | `oklch(0.235 0.009 120)` | menus, dialogs |
| `--muted` | `oklch(0.948 0.005 100)` | `oklch(0.245 0.009 120)` ≈ `#20211c` | quiet surfaces |
| `--accent` | `oklch(0.925 0.008 100)` | `oklch(0.285 0.011 120)` | hover, selected row |
| `--border` | `oklch(0.88 0.008 100)` | foreground at 10 % ≈ `#2d2e29` | hairlines |
| `--input` | `oklch(0.84 0.01 100)` | foreground at 16 % | field borders |
| `--foreground` | `oklch(0.21 0.012 120)` | `oklch(0.95 0.008 95)` ≈ `#f0eee9` | text |
| `--muted-foreground` | `oklch(0.48 0.015 110)` | `oklch(0.74 0.013 100)` ≈ `#acaba2` | secondary text |
| `--primary` | `oklch(0.55 0.115 68)` bronze | `oklch(0.82 0.14 78)` ≈ `#f6b84d` amber | actions, current |
| `--success` | `oklch(0.52 0.13 150)` | `oklch(0.76 0.15 148)` ≈ `#66cb79` | done, ready |
| `--warning` | `oklch(0.56 0.14 52)` | `oklch(0.78 0.13 60)` ≈ `#f4a25c` | caution |
| `--destructive` | `oklch(0.53 0.2 27)` | `oklch(0.68 0.19 25)` ≈ `#f75d59` | error, skipped |
| `--info` | `oklch(0.52 0.12 245)` | `oklch(0.74 0.11 240)` ≈ `#65b4e9` | information |

Contrast (WCAG AA): dark text 7–16:1, light secondary text ≥ 5.2:1, bronze on card 4.9:1, warning 4.9:1.
Status colours always come with a label or icon, never colour alone.

### Heart-rate zones

One red hue ordered light → dark, so the order reads without colour vision (validated as an ordinal ramp in
both themes). Tokens `--zone-0…5`, hex in `lib/design/palette.ts` (`ZONE_COLORS`):

| Z0 (below) | Z1 | Z2 | Z3 | Z4 | Z5 |
|---|---|---|---|---|---|
| `#8a8b80` | `#ed9a9a` | `#e57573` | `#d64f4e` | `#be2e31` | `#9b1e22` |

### Categorical (sports and chart series)

Fixed order, never cycled; a sport has the same colour in the calendar, lists and charts
(`SERIES` in `lib/design/palette.ts`, mapping in `lib/calendar/category.ts`).

| blue `#338ced` | orange `#e76624` | aqua `#00a888` | yellow `#d28e05` | magenta `#e24d8b` | green `#0aac23` | violet `#9887ef` | red `#eb6263` | gray `#8a8b80` |
|---|---|---|---|---|---|---|---|---|
| running, CTL | cycling, ATL | trail | rucking | walking | hiking, TSB | strength | karate (legacy) | other |

Canvas libraries (uPlot, Leaflet) and the e-mail cannot read CSS variables, so they import the hex values from
`lib/design/palette.ts`. A test (`lib/design/palette.test.ts`) keeps the CSS and TS zone values in sync.

## Type

Google Fonts via `next/font`, both with Czech diacritics (latin-ext) and tabular figures.

- **Barlow** (`--font-sans`, 400–700): body text and controls.
- **Barlow Condensed** (`--font-display`, 500–700): headings, labels, numeric readouts.

| Role | Style |
|---|---|
| Display readout | Barlow Condensed 600, 40/40, `num` |
| H1 | `page-title`: Barlow Condensed 600, 32 px (36 from `sm`), line-height 1.05 |
| H2 / card title | Barlow Condensed 600, 20/28 (card 18) |
| Label | `label-caps`: Barlow Condensed 600, 12 px, uppercase, +0.06em, muted |
| Body | Barlow 400, 16/24 (UI 14/20) |
| Small | Barlow 400, 12/16, muted |

Every number that changes or is compared uses the `num` utility (tabular, lining figures). Units are smaller
and muted next to the value (`StatTile` splits them with `lib/design/units.ts`).

## Space, radius, elevation

- Spacing: Tailwind 4 px scale; cards `px-4 sm:px-5`, page gaps 16–24 px, sections 40 px.
- Radius: xs 2, sm 3, md 4, lg 6 (cards), xl 8 px. Badges are `rounded-sm`, not pills.
- **Notch:** cards have one bevelled top-right corner (`notch` utility, `corner-shape: bevel` where supported,
  plain radius elsewhere). This is the signature; do not add other decoration.
- Elevation: hairline borders instead of shadows. Only popovers and dialogs get a shadow.
- Touch targets: at least 40 px on phones (buttons `h-10`, nav items `min-h-11`/`min-h-14`).

## Icons

Lucide, stroke 1.75–2.25, 16 px in text and card titles, 20 px in bars. Decorative icons are
`aria-hidden` and muted; only icons inside primary actions take the accent colour.

## Data visualisation

- Colour by job: categorical = sport identity, sequential = zones, status = readiness. Never mix.
- One y-axis per chart; thin 2 px lines; recessive grid; legend when there are two or more series.
- Text in charts uses text colours, never the series colour.

## Components

Header with lockup and 5 sections; on phones a bottom bar (Dnes, Kalendář, Výkon, Trénink, Profil) with an amber
top indicator. Section tabs are underline tabs. Stat tile = label-caps + condensed number + muted unit. Cards
(`components/ui/card.tsx`), buttons (`button.tsx`: default, outline, secondary, ghost, destructive), inputs
(`input.tsx`, inset background), segmented control (`segmented.tsx`), empty state (`empty-state.tsx`).
All shown on `/design`.

## Composition

A screen is one focal block plus flat sections, not a stack of identical cards.

- **PageHeader** (`components/layout/page-header.tsx`): `page-title`, a muted meta line, actions on the right.
- **Focal block:** the one card on the page (notch, border). On Dnes it is the briefing: readiness + today's
  task with the primary action + tomorrow.
- **Section** (`components/layout/section.tsx`): hairline rule on top, `font-display` h2, optional link
  right. Secondary content lives here, without a card.
- **Readiness scale** (`components/checkin/readiness-scale.tsx`): a linear instrument scale with ticks, three
  bands and a needle, instead of a ring. Signature element next to the notch.
- **Status marks:** drawn Lucide icons (`status-mark.tsx`; in the calendar a CSS mask), never text glyphs or
  emoji. Sport identity is a 10 px square in the sport colour, never a bar down the side of a box.
- Supersets and other groups: dashed outline, not a coloured side bar.

## Motion

Motion reports a change of state, nothing else.

- 150 ms ease-out for hover and press; press = `scale(0.97)` (felt, not watched). Easing `--ease-out`.
- 200 ms for expanding panels and switching tabs; animate `transform` and `opacity` only.
- One authored moment: a set marked done locks in (check settles from 80 %, 220 ms, `.set-done`) with a 12 ms
  vibration on Android (`lib/workout/haptics.ts`). The rest timer drains a line with `scaleX`.
- No page entrances, bounces or count-ups. `prefers-reduced-motion` turns all transitions off (`app/globals.css`).

## Voice

Czech, informal "ty", short and direct like a good coach. No exclamation marks, no emoji. Errors say what
happened and what comes next. Domain terms (TRIMP, hrTSS, CTL/ATL/TSB, RIR, e1RM) stay.

| Situation | Copy |
|---|---|
| Empty plan | Dnes nic naplánováno. Vyber jednotku, nebo si dej volno. |
| Missing check-in | Dnešní check-in ještě chybí. Zabere 20 vteřin. |
| Set saved | Uloženo. Pauza 2:00, pak další série. |
| Warning | Tři dny pod průměrem. Zvaž lehčí den. |
| Sync error | Garmin teď neodpovídá. Zkusím to znovu za hodinu, nic se neztratí. |

## Using the tokens (Tailwind 4 + shadcn/ui)

Tokens are CSS variables in `app/globals.css` and are exposed to Tailwind through `@theme inline`, so they work
as utilities: `bg-card`, `text-muted-foreground`, `border-border`, `bg-success/15 text-success`, `text-zone-3`,
`font-display`, `rounded-lg`. The dark theme is `[data-theme="dark"]` on `<html>` (`@custom-variant dark`), so
`dark:` variants still work, but prefer semantic tokens over raw palette classes (`emerald-500`, `zinc-400` …).
shadcn components in `components/ui` read the same variables; new ones added with `npx shadcn@latest add`
inherit the theme, then get the radius and `font-display` title treatment by hand.
