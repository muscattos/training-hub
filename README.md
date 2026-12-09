# Talon

[![CI](https://github.com/muscattos/training-hub/actions/workflows/ci.yml/badge.svg)](https://github.com/muscattos/training-hub/actions/workflows/ci.yml)

Personal training dashboard for Garmin data (Fenix 6X Pro + HRM-Pro Plus): FIT import, heart-rate zone analytics,
training plan calendar and a secret share link for a coach (read access plus comments; a link with plan-edit rights
can also add, edit, move, delete and import runs in the calendar).

**Stack:** Next.js (App Router, TypeScript) · Tailwind CSS + shadcn/ui · Supabase (Postgres, Auth, Storage, RLS) · Vercel · Vitest

## Development

```bash
npm install
cp .env.example .env.local   # fill in Supabase URL + publishable key
npm run dev                  # http://localhost:3000
npm test                     # unit tests
npm run typecheck            # types
```

Every pull request runs tests, types, lint and a production build in GitHub Actions (`.github/workflows/ci.yml`).

Docs: [`docs/SPEC.md`](docs/SPEC.md), [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/ROADMAP.md`](docs/ROADMAP.md).
