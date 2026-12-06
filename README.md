# Sindhi Learning

Duolingo-style desktop web app for learning Sindhi, in Perso-Arabic or Devanagari script,
with English or Hindi as the support language.

Design: [`docs/specs/2026-12-04-sindhi-learning-design.md`](docs/specs/2026-12-04-sindhi-learning-design.md)

## Prerequisites

- Node 24+, pnpm, `psql` (for `pnpm db:seed`)
- A hosted Supabase project

## Quick start

```bash
pnpm install
cp .env.example .env.local    # fill in values from your Supabase dashboard
pnpm db:seed                  # one-time: sample content (skips if content exists)
pnpm dev                      # applies pending migrations, then http://localhost:5173
```

Every `pnpm dev` / `pnpm preview` first applies any new file in `supabase/migrations/`
to the hosted database. Already-applied migrations are skipped; a failing migration
stops startup.

## Scripts

| Command           | What it does                                                      |
| ----------------- | ----------------------------------------------------------------- |
| `pnpm dev`        | Apply pending migrations, then Vite dev server on port 5173       |
| `pnpm build`      | Typecheck + production build (never touches the database)         |
| `pnpm check`      | Typecheck, lint, format check, unit tests                         |
| `pnpm db:migrate` | Apply pending migrations to hosted Supabase                       |
| `pnpm db:seed`    | One-time sample content (no-op if content exists)                 |
| `pnpm db:types`   | Regenerate `src/lib/database.types.ts` from the hosted schema     |
| `pnpm db:test`    | pgTAP security tests on hosted DB (each file rolled back)         |
| `pnpm auth:push`  | Push auth settings + email templates from `supabase/config.jsonc` |

## Email

Until custom SMTP is configured, Supabase's built-in email only delivers to the
project's team members (a few per hour). Add a provider (e.g. Resend) before
inviting other learners.

## Security

Only the **publishable** key goes in `VITE_*` env vars (Vite exposes only those to the
browser). `SUPABASE_DB_URL` and `SUPABASE_ACCESS_TOKEN` are secrets used only by
`scripts/supabase-remote.mjs`; they live in the gitignored `.env.local` and must never be
committed.
The app refuses to start if it detects a service_role key in its env.
