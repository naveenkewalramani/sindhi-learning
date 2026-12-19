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
| `pnpm content:review` | Write out/content-review.html for our own content review          |
| `pnpm db:types`       | Regenerate `src/lib/database.types.ts` from the hosted schema     |
| `pnpm db:test`        | pgTAP security tests on hosted DB (each file rolled back)         |
| `pnpm auth:push`      | Push auth settings + email templates from `supabase/config.jsonc` |
| `pnpm test:int`       | Integration tests against hosted Supabase (opt-in, see Testing)   |
| `pnpm test:e2e`       | Playwright browser tests (hosted specs opt-in, see Testing)       |

## Content

The course lives in `src/content/course.ts` and is validated by tests. Edit it there,
never in the Supabase table editor: the next `pnpm content:sync` would undo the edit.

- **Keys and slugs are permanent.** A spelling fix keeps the key, so the row, its audio
  and learner progress stay attached. The sync refuses to delete a lesson that learners
  have progress on, or an item that has a recorded clip.
- **Review loop (no outside reviewers).** Check each spelling against at least two
  published references, then run `pnpm content:review` and go through
  `out/content-review.html`, ticking or correcting each card. Apply the fixes, set
  `verified: true` on the items that passed, and sync.
- Changing an item's text clears its TTS clip. Run `sindhi-tts generate` afterwards
  (see `tools/tts`).

## Testing

| Suite                                     | Command                            | Needs                        | Where                         |
| ----------------------------------------- | ---------------------------------- | ---------------------------- | ----------------------------- |
| Unit and component (Vitest, jsdom, fakes) | `pnpm test` / `pnpm check`         | nothing                      | local + CI                    |
| TTS tool (pytest)                         | `cd tools/tts && uv run pytest`    | nothing                      | local + CI                    |
| SQL and RLS (pgTAP)                       | `pnpm db:test`                     | `SUPABASE_DB_URL`            | local, hosted DB, rolled back |
| Integration (real API modules)            | `E2E_ALLOW_HOSTED=1 pnpm test:int` | `SUPABASE_SECRET_KEY`        | local only                    |
| Browser, public pages                     | `pnpm test:e2e`                    | dev server (started for you) | local                         |
| Browser, learner journeys                 | `E2E_ALLOW_HOSTED=1 pnpm test:e2e` | `SUPABASE_SECRET_KEY`        | local only                    |

Hosted suites create real users in the hosted project, which is the future production
database, so they only run with `E2E_ALLOW_HOSTED=1`:

- No email is ever sent. Users are created and their sign-up and reset codes fetched with
  the Auth admin API (`generateLink`), using the secret key from `.env.local`.
- Test users are `e2e-…@sindhi-learning.test` (override with `E2E_EMAIL_DOMAIN`). Each test
  deletes its users; their profile, progress and reviews cascade. Each run first sweeps test
  users older than an hour, left by crashed runs. Nothing else is ever deleted.
- Browser tests pin `Math.random` in the page and rebuild the same lesson plan in Node, so
  they always know the right answer.
- CI (`.github/workflows/ci.yml`) runs only the suites that need no secrets.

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
