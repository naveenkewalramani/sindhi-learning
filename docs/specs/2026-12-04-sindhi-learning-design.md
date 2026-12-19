# Sindhi Learning App — v1 Design

Date: 2026-12-04
Status: Approved (sections 1–2 approved in brainstorm; section 3 engineer-defined, open for review)

## Goal

Duolingo-style desktop web app that teaches Sindhi to English and Hindi speakers, including
heritage speakers who understand spoken Sindhi but cannot read it.

## Decisions

| Area              | Decision                                                                                                                                          |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Scripts           | Perso-Arabic **and** Devanagari; learner picks, can switch anytime. Every item stores `arabic`, `devanagari`, `roman`.                            |
| Support languages | English, Hindi                                                                                                                                    |
| Platform          | Desktop web only                                                                                                                                  |
| Audio             | Text-to-speech, generated offline, stored in Supabase Storage. Recorded clips override TTS (`audio_source`).                                      |
| Accounts          | Open sign-up, email + password. Email confirmed with a 6-digit code; password reset by 6-digit code. No magic links, no invites, no Google in v1. |
| Content           | Authored in `src/content/course.ts` (typed, validated in tests) and synced to Postgres by `pnpm content:sync`. Not edited in the table editor.    |
| Stack             | Vite + React + TypeScript SPA, Supabase (Auth, Postgres, Storage), Python/uv TTS tool                                                             |

Out of scope for v1: mobile layout, leaderboards, typing exercises,
placement test, custom admin UI.

## 1. Architecture and data model

```
Browser (React SPA)
   │ supabase-js
   ▼
Supabase ── Auth
        ├─ Postgres (content + progress, RLS)
        └─ Storage (public audio bucket)
            ▲
tools/tts (Python, uv) — generates missing clips, uploads, writes audio_path
```

**Content tables** — readable by authenticated users; writable only via dashboard / service role.

- `letters` — arabic, devanagari, roman, name, audio_path, audio_source, verified, sort_order
- `words` — arabic, devanagari, roman, meaning_en, meaning_hi, audio_path, audio_source, verified
- `sentences` — arabic, devanagari, roman, meaning_en, meaning_hi, audio_path, audio_source, verified
- `sentence_tokens` — sentence_id, position, word_id (tiles; guarantees script alignment)
- `units` — title_en, title_hi, sort_order
- `lessons` — unit_id, title_en, title_hi, kind (`alphabet` | `vocab` | `sentences`), sort_order
- `lesson_items` — lesson_id, sort_order, letter_id | word_id | sentence_id (check: exactly one set, so FKs guarantee the item exists)

**User tables** — RLS: owner only.

- `profiles` — id (= auth.users.id), display_name, script_pref, support_lang, track (`beginner` | `heritage`), show_roman,
  xp, streak_count, last_active_date, onboarded_at
- `lesson_progress` — user_id, lesson_id, completed_at, best_score, attempts
- `lesson_completions` — one row per finished run: id (client-generated uuid), user_id, lesson_id, score, xp_earned, first_completion, local_date

`audio_path` is a path in the `audio` Storage bucket (not a full URL) so data is portable across environments. `verified` marks rows that passed our self-check (spelling matched against published references, meaning and audio checked by ear). There are no outside reviewers (decided 2026-12-10).

Exercises are **generated at runtime** from lesson items; no per-exercise authoring.

## 2. Learner flow

1. Sign up — email + password (min 8 chars) → 6-digit code emailed → confirm. Existing email → "You already have an account, please log in". Log in with email + password; unconfirmed accounts are sent back to code entry with a fresh code. Forgot password → 6-digit code → new password.
2. Onboarding — script, support language, starting point (`beginner` / `heritage`).
   v1: both tracks follow the same path; heritage only changes hints (romanization on request).
   Skipping lessons for heritage learners is on the roadmap.
3. Home — vertical unit path; lesson unlocks when previous completes; header: streak, XP, script toggle.
4. Lesson — 10–12 exercises:
   - New item shown first as a teaching card (script, roman, meaning, audio).
   - Recognition before production.
   - Wrong answers re-queued at end; lesson ends when all answered correctly.
   - Feedback per answer: correct/incorrect, right answer, audio.
   - End screen: XP, accuracy, streak.
5. Exercise types: letter recognition (both directions), translation MCQ (both directions),
   listen-and-pick, sentence builder (tokens + 2–3 distractor tiles).
6. Romanized hint under script — on by default, toggleable.

v1 content: Unit 1 alphabet (groups of ~6 letters), Unit 2 greetings & family, Unit 3 simple sentences.
Vocab lessons only use already-taught letters.

## 3. Engineering (performance, auth, errors, testing)

**Performance**

- `get_lesson(lesson_id)` RPC returns items + distractor pool in one round trip.
- Preload all lesson audio at lesson start.
- Exercise generation: pure function, seeded RNG, client-side.
- TanStack Query for content with long `staleTime`.
- Self-hosted, subset Noto Naskh Arabic + Noto Sans Devanagari, preloaded, `font-display: swap`.
- `dir="rtl"` per text element for Arabic script, not whole page.
- Budget: < 200 KB JS gzipped initial, LCP < 1.5 s, route-level code splitting.

**Auth and data integrity**

- Supabase Auth, email provider only, PKCE client. `profiles` row created by trigger on `auth.users` insert.
- Email templates send `{{ .Token }}` (6-digit code), never links. Codes expire after 15 min; max one email per address per 60 s (UI resend cooldown matches).
- "Already registered" is surfaced deliberately (detected via empty `identities` on sign-up). Trade-off accepted: allows account enumeration; mitigated by Supabase auth rate limits, CAPTCHA can be added later.
- `/verify`, `/reset`, `/logout` live outside route guards: verifying a code or signing out changes the session mid-flow, and guards would otherwise redirect before the page finishes.
- Query cache cleared on `SIGNED_OUT` so one learner's data never shows for the next on a shared browser.
- RLS enabled on every table. Content: `select` for `authenticated`. User tables: `auth.uid() = user_id`.
- XP/streak computed server-side in `complete_lesson(completion_id, lesson_id, score, tz)` (security definer). The client generates `completion_id` before the first attempt, so retries never double-award.
- Only the publishable key (`sb_publishable_…`) ships to the browser. Secret / service_role key used only by `tools/tts`, never committed.
- Column-level grants: learners may update only preference columns on `profiles`; `xp`, `streak_count`, and `lesson_progress` are written only by security-definer functions.

**Error handling**

- Network failure on lesson load: retry with backoff, then friendly error with retry button.
- `complete_lesson` failure: persist result in localStorage queue, retry on next app load / reconnect.
- Missing audio: hide play button, exercise still works (listen-and-pick skipped for that item).
- Auth expiry: supabase-js auto-refresh; on hard failure redirect to sign-in, preserving return path.

**Testing**

- Vitest unit tests for exercise engine (deterministic via seed), scoring, streak logic.
- SQL tests (pgTAP via `supabase test db`) for RLS policies and `complete_lesson`.
- React Testing Library for exercise components.
- Integration tests (`pnpm test:int`) run the real API modules against hosted Supabase;
  Playwright (`pnpm test:e2e`) covers public pages, the learner journey (log in → onboarding →
  first lesson → XP saved) and a review session. Hosted suites are opt-in
  (`E2E_ALLOW_HOSTED=1`), never send email (admin `generateLink` returns codes) and delete
  their `@sindhi-learning.test` users (phase 9).
- CI runs `pnpm check`, content validation, build and the TTS tool's tests on every push.

**TTS spike (phase 6)**

- Meta MMS-TTS has no Sindhi model, so the spike uses `ai4bharat/indic-parler-tts` instead
  (Apache-2.0, lists Sindhi, gated on Hugging Face). Other candidates publish no weights.
- `sindhi-tts spike` reads ~20 words, including the implosives (ٻ ڄ ڏ ڳ), aspirates and
  retroflexes. Each word is read from both Arabic and Devanagari spelling, and the output is an
  HTML rating sheet that we score by ear from 1 to 5.
- Decision rule: if clips average 4 or higher, generate everything from the better script.
  Anything rated 3 or lower is regenerated from the other script, or left without audio (the
  exercise still works). Recordings are optional, never required.
- Recordings path: `sindhi-tts import-recordings` uploads files named `word-12.m4a` etc. They are
  stored as `audio_source = recorded`, and TTS never overwrites them.
- Clip paths include a content hash, so a replaced clip gets a new URL. This keeps long CDN caching
  safe. The `audio` bucket is public-read, limited to 1 MB per file, and writable only by the
  secret key.

## Progress rules (phase 5)

- XP: first completion of a lesson = 10 + accuracy bonus (score / 10, so 10–20). Replays = 5.
- Streak by the learner's calendar day (browser time zone sent as `tz`; unknown zones fall back to UTC):
  active today → unchanged; active yesterday → +1; otherwise → 1. Home shows 0 once a day is missed
  (the stored count only updates on completion).
- Unlocking: first lesson always open; each lesson opens once the previous one in course order is
  done; done lessons stay open for practice. Judged per lesson, so content added later is slotted in
  without re-locking finished lessons. Enforced in the client only (content order may change), not
  by `complete_lesson`.
- Heritage learners skip nothing in v1 (product decision, 2026-12-07). See Roadmap.
- Saving: the result is queued in localStorage _before_ the request; removed on success or on a
  permanent rejection (bad score, unknown lesson, reused id). Otherwise retried on app load and on
  the browser's `online` event.

## Spaced review (phase 8)

- Scheduling: Leitner boxes 1–6 with intervals of 1, 3, 7, 14, 30, 60 days. Finishing a lesson
  enrols its letters, words and sentences in box 1, due tomorrow (replays never reset a schedule).
  Right on the first try → next box, due after that box's interval; wrong → box 1, due tomorrow,
  `lapses + 1`. Dates are the learner's calendar day (`tz`, as for streaks).
- An item is "right" only if every exercise about it in the session was right on the first try.
- Session: `get_review(tz, limit 15)` returns the most overdue items (then lowest box), with
  distractors from items the learner has already learned. One recall exercise per item, no
  teaching cards, no "Practice again".
- XP: one per item right first time (minimum 1). A review counts as activity for the streak.
- Saving: `complete_review(review_id, results, tz)` is idempotent per `review_id`; results are
  queued in localStorage first and flushed after queued lessons (a review may cover items a
  queued lesson schedules).
- Home: a review card above the path once anything is learned — "N items to review" when due,
  otherwise "All caught up · next review in N days".

## Content (phase 7)

- Source of truth: `src/content/course.ts`. Validation (`src/content/validate.ts`, run by
  `pnpm test` and before every sync) checks scripts, duplicates, distinct meanings, 3–8 items
  per lesson, each item taught exactly once, and teaching order: words use only letters from
  earlier lessons, and sentences use only words already taught. Sentence text is derived from
  its words, so the tiles always match.
- Stable keys: letters, words and sentences have a `key` column, and units and lessons a
  `slug`. A spelling fix keeps the key, so the row id, audio and progress stay attached.
- `pnpm content:sync` runs `supabase/content/sync.sql` in one transaction. It upserts by
  key, rebuilds lesson items and tiles, and deletes rows missing from the file. It aborts
  rather than delete a lesson with learner progress or an item with a recorded clip. A text
  change clears the TTS clip, and a recorded clip is flagged for re-checking.
  `--dry-run` previews the changes.
- Self-review: `pnpm content:review` writes a self-contained HTML sheet. Each
  card has ✓/✗ and a correction field. Answers are saved on the device and reset if the
  text changes. "Copy results" produces a list of fixes to apply. Items that pass the
  self-check (see `docs/plans/content-roadmap.md`) get `verified: true`.
- v1 draft: Unit 1 has the whole alphabet (53 letters including ء, in 9 lessons). Unit 2 has
  greetings, family, grandparents, aunts and uncles. Unit 3 has three sentence lessons. Every
  item is unverified, and open questions are marked with `note`.
- pgTAP tests build their own fixture course (negative sort orders), so they never depend
  on real content.
- v1.1 draft (phase 10): Unit 4 (pronouns and "to be"), Unit 5 (home and kitchen, `جو/جي`)
  and Unit 6 (numbers 1–10, days, today/tomorrow). Unverified, like v1.

## Grammar tips (phase 10)

- A lesson may carry `tip: { en, hi, note? }` in `course.ts`. Text is at most 320 characters
  per language and may embed `{word:key}` / `{letter:key}` placeholders. Validation requires
  every placeholder to be taught in this lesson or earlier, so a tip never shows an unknown word.
- Sync resolves placeholders into segments (`{text}` or `{sindhi: {arabic, devanagari,
roman}}`) and stores them in `lessons.tip` (jsonb, check constraint: null or non-empty `en`
  and `hi` arrays). `get_lesson` returns it as `lesson.tip`.
- The engine puts the tip first in `buildLessonPlan` as a `tip` step (no exercise, no score).
  Reviews never show tips. `TipStep` renders Sindhi in the learner's script, with roman in
  brackets when roman hints are on. A malformed tip from the server is dropped, not shown.
- `pnpm content:review` adds a `tip:<lesson>` card so tips get the same self-review.

## Environments and migrations

- App and tooling use one hosted Supabase project (no local Docker stack). Credentials in
  gitignored `.env.local`; only `VITE_*` values reach the browser.
- `pnpm dev` / `pnpm preview` run `scripts/supabase-remote.mjs migrate` first →
  `supabase db push --remote=$SUPABASE_DB_URL`. Applied migrations are tracked in
  `supabase_migrations.schema_migrations`; only new files run. Failure blocks startup.
  `pnpm build` never migrates.
- Auth settings and email templates are config-as-code (`supabase/config.jsonc` →
  `pnpm auth:push`).
- Risk accepted for now: a single database means migrations run from a laptop against
  the only (future production) database. Before real users: split dev/prod projects,
  prod migrations via CI only.
- Built-in Supabase email reaches team members only; custom SMTP (e.g. Resend) required
  before open sign-up for others.

## Build order

0. Scaffold — repo, Vite/React/TS, lint, tests, layout, fonts, local Supabase
1. DB schema — migrations, RLS, triggers, seed sample
2. Exercise engine — pure TS + tests
3. Auth + onboarding
4. Lesson player UI
5. Progress — `complete_lesson`, streak/XP, home path
6. TTS spike + audio pipeline
7. Content seeding
8. Spaced review
9. Integration, browser and CI tests
10. Grammar tips + content units 4–6

## Roadmap (after v1)

- **Heritage skips.** Let heritage learners skip lessons they already know by ear. Decide
  which ones (e.g. Unit 2 vocab, never the alphabet) and how: a `lessons.track` column, or a
  short placement check. Decided 2026-12-07: no skips in v1.
- Dev/prod Supabase split before real users; custom SMTP for auth emails.
