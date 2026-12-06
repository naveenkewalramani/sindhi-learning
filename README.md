# Sindhi Learning

Duolingo-style desktop web app for learning Sindhi, in Perso-Arabic or Devanagari script,
with English or Hindi as the support language.

Design: [`docs/specs/2026-12-04-sindhi-learning-design.md`](docs/specs/2026-12-04-sindhi-learning-design.md)

## Prerequisites

- Node 24+, pnpm, `psql` (for `pnpm content:sync`)
- A hosted Supabase project

## Quick start

```bash
pnpm install
cp .env.example .env.local    # fill in values from your Supabase dashboard
pnpm content:sync             # load the course from src/content/course.ts
pnpm dev                      # applies pending migrations, then http://localhost:5173
```

Every `pnpm dev` / `pnpm preview` first applies any new file in `supabase/migrations/`
to the hosted database. Already-applied migrations are skipped; a failing migration
stops startup.

## Scripts

| Command               | What it does                                                      |
| --------------------- | ----------------------------------------------------------------- |
| `pnpm dev`            | Apply pending migrations, then Vite dev server on port 5173       |
| `pnpm build`          | Typecheck + production build (never touches the database)         |
| `pnpm check`          | Typecheck, lint, format check, unit tests                         |
| `pnpm db:migrate`     | Apply pending migrations to hosted Supabase                       |
| `pnpm content:check`  | Validate src/content/course.ts (also part of `pnpm test`)         |
| `pnpm content:sync`   | Make hosted content match course.ts (`--dry-run` to preview)      |
| `pnpm content:review` | Write out/content-review.html for a native-speaker review         |
| `pnpm db:types`       | Regenerate `src/lib/database.types.ts` from the hosted schema     |
| `pnpm db:test`        | pgTAP security tests on hosted DB (each file rolled back)         |
| `pnpm auth:push`      | Push auth settings + email templates from `supabase/config.jsonc` |

## Content

The course lives in `src/content/course.ts` and is validated by tests. Edit it there,
never in the Supabase table editor: the next `pnpm content:sync` would undo the edit.

- **Keys and slugs are permanent.** A spelling fix keeps the key, so the row, its audio
  and learner progress stay attached. The sync refuses to delete a lesson that learners
  have progress on, or an item that has a recorded clip.
- **Review loop.** Run `pnpm content:review` and send `out/content-review.html` to a
  native speaker. They tick each card and send back the copied results. Apply the fixes,
  then set `verified: true` on the approved items and sync.
- Changing an item's text clears its TTS clip. Run `sindhi-tts generate` afterwards
  (see `tools/tts`).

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
