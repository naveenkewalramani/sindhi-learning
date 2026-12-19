# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Duolingo-style desktop web app for learning Sindhi (Perso-Arabic or Devanagari script, English or
Hindi support language). Vite + React 19 + TypeScript SPA on hosted Supabase (Auth, Postgres,
Storage), plus a Python/uv TTS tool. Source of truth for product and engineering decisions:
`docs/specs/2026-12-04-sindhi-learning-design.md`. Forward plans live in `docs/plans/`.

## Commands

```bash
pnpm dev                 # applies pending migrations to HOSTED Supabase, then Vite on :5173 (strict port)
pnpm check               # tsc -b + oxlint + prettier --check + vitest (what CI runs)
pnpm test                # vitest (jsdom): src/**/*.test.ts(x) and tests/**/*.test.ts
pnpm exec vitest run src/engine/session.test.ts    # single file
pnpm exec vitest run -t "awards XP"                # single test by name
pnpm build               # typecheck + production build (never touches the DB)

pnpm db:migrate          # apply new supabase/migrations/* to hosted
pnpm db:types            # regenerate src/lib/database.types.ts after a schema change
pnpm db:test             # pgTAP files in supabase/tests/database (hosted, each file rolled back)

pnpm content:check       # validate src/content/course.ts (also covered by pnpm test)
pnpm content:sync --dry-run   # preview; without --dry-run it writes hosted content
pnpm content:review      # out/content-review.html for our own content review

E2E_ALLOW_HOSTED=1 pnpm test:int   # integration tests, real API modules vs hosted
pnpm test:e2e                      # Playwright; public specs only
E2E_ALLOW_HOSTED=1 pnpm test:e2e   # plus learner journeys (needs SUPABASE_SECRET_KEY)

cd tools/tts && uv run pytest && uv run ruff check . && uv run ruff format --check .
```

All Supabase scripts go through `scripts/supabase-remote.mjs`, which loads `.env` / `.env.local`
and calls the Supabase CLI with `--remote=`. There is no local Supabase/Docker stack.

## Environment and safety

- **Hosted Supabase is the only database and is treated as future production.** Commands that
  write to it (`content:sync`, `db:test`, hosted test suites, `auth:push`) need explicit user
  consent per run. Never bake `--yes` into scripts.
- Secrets live only in gitignored `.env.local`: `SUPABASE_DB_URL`, `SUPABASE_ACCESS_TOKEN`,
  `SUPABASE_SECRET_KEY`. Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` may reach
  the browser; `src/lib/env.ts` rejects a secret key in a `VITE_` variable. Check env var names,
  never print values.
- Hosted tests never send email: users and sign-up/reset codes come from the Auth admin API
  (`generateLink`), and test users are `e2e-…@sindhi-learning.test`, deleted after each test.
- Workflow: one branch per phase (`phase-N-…`), merged to `main` with `--no-ff`. Commits are
  GPG-signed. Commit, merge and push only when the user asks.

## Architecture

**Engine (`src/engine/`) is pure TypeScript, no React or I/O.** `generate.ts` turns
`LessonContent` (items + distractor pool) into a plan of teach/exercise steps using a seeded RNG
(`rng.ts`), so a seed fully determines a lesson. `buildReviewPlan` is the review variant (one
recall exercise per item, no teaching). `session.ts` is an immutable reducer: wrong answers
re-queue the exercise, `score()` is first-try accuracy, `itemResults()` reports per-item
first-try correctness for spaced review. Tests rely on determinism: pin `Math.random`, rebuild
the same plan, and drive the UI with `src/test/lessonDriver.ts` (the browser suite does the same
via `e2e/driver.ts`).

**Services are injected, not imported.** `src/app/services.tsx` defines `Services`
(`auth`, `profile`, `lesson`, `progress`, `storage`). `AppProviders` wires real
`create*Api(supabaseClient)` factories; component tests use `renderApp` with the fakes in
`src/test/renderApp.tsx`. No mocking library. Feature APIs (`src/features/*/…Api.ts`) map
snake_case RPC payloads to camelCase domain types; TanStack Query hooks sit on top
(`useLesson.ts`, `useProgress.ts`, `useProfile.ts`).

**Server owns scoring and scheduling.** XP, streaks and spaced-repetition boxes are computed in
security-definer Postgres functions (`complete_lesson`, `complete_review`, `get_lesson`,
`get_review`, `review_summary` in `supabase/migrations/`). Learners can only update preference
columns on `profiles`; RLS is on every table. Dates use the learner's calendar day via a `tz`
argument. Saves are idempotent on a client-generated UUID and are written to a localStorage
queue (`completionQueue.ts`) before the request, flushed on load and on `online`
(`useCompletionSync`). Lesson unlock order is enforced in the client only (`progress/path.ts`).

**Content is code.** The course is authored in `src/content/course.ts` (typed in `types.ts`,
validated by `validate.ts` in tests) and synced to Postgres by `scripts/content.ts` →
`supabase/content/sync.sql` in one transaction, matching rows by stable `key`. Keys and slugs
are permanent; sync aborts rather than delete lessons with learner progress or items with
recorded audio. Never edit content in the Supabase table editor. Course data is not bundled into
the app; it is fetched via RPC.

**Audio.** `tools/tts` (Python 3.12, uv, Typer) generates or imports clips into the public
`audio` bucket; paths (not URLs) are stored on rows, with a content hash in the path. Recorded
clips (`audio_source = recorded`) are never overwritten by TTS. The heavy model deps are an
optional extra (`uv sync --extra model`); tests use fakes.

**No outside reviewers.** There are no native-speaker reviewers or voice actors: content is
drafted, checked against published references and voiced (TTS) by us. `verified: true` means
an item passed that self-check (see `docs/plans/content-roadmap.md`, "Our workflow").
Recordings are optional, never a dependency.

**Routing and auth.** Routes are lazy-loaded in `src/app/App.tsx` behind guards in
`src/app/guards.tsx` (`GuestOnly`, `RequireAuth`, `RequireOnboarded`). `/verify`, `/reset` and
`/logout` sit outside the guards on purpose: they change the session mid-flow. Auth is email +
password with 6-digit email codes (no magic links). Auth config and email templates live in
`supabase/config.jsonc` and are pushed with `pnpm auth:push`.

**Scripts and UI text.** Sindhi text objects carry `arabic`, `devanagari` and `roman`;
`ScriptText` renders the learner's script with `dir="rtl"` per element for Arabic. UI copy is
kept in per-feature `copy` objects with `en` and `hi` entries; add both when adding strings.

## Testing layers

| Layer                                           | Location                          | Runs in                  |
| ----------------------------------------------- | --------------------------------- | ------------------------ |
| Engine, components, pages (fakes)               | `src/**/*.test.ts(x)`             | `pnpm test`, CI          |
| Hosted-test helpers (pure parts)                | `tests/hosted/*.test.ts`          | `pnpm test`, CI          |
| SQL, RLS, RPCs (pgTAP, self-contained fixtures) | `supabase/tests/database/`        | `pnpm db:test`           |
| Integration vs hosted                           | `tests/integration/*.int.test.ts` | `pnpm test:int` (opt-in) |
| Browser                                         | `e2e/*.spec.ts`                   | `pnpm test:e2e`          |
| TTS tool                                        | `tools/tts/tests/`                | pytest, CI               |

`tsconfig.integration.json` covers `tests/`, `e2e/` and the Playwright/Vitest-integration
configs (Node types); `tsconfig.app.json` covers `src/` only.
