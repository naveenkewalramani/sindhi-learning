# Phase 9: integration and end-to-end tests against hosted Supabase

Status: Built; hosted runs waiting on `SUPABASE_SECRET_KEY` · Branch: `phase-9-e2e` · Date: 2026-12-07

## Why now

Phases 3–8 are covered by unit tests (fakes) and pgTAP (SQL only). Nothing proves the real app,
real Auth and the real database work together. The old Playwright and integration suites were
removed with the local stack (`7a9d8ab`) because they read codes from Mailpit. Hosted Supabase has
no inbox we can read, and its built-in mailer only reaches team members and is rate limited, so
tests must never send email.

## Approach

Use the Auth **admin API** (secret key, Node only) to create and verify users without email:

| Need                           | Admin call                                                                                   | Sends email? |
| ------------------------------ | -------------------------------------------------------------------------------------------- | ------------ |
| Confirmed user for login tests | `auth.admin.createUser({ email, password, email_confirm: true })`                            | No           |
| Sign-up code                   | `auth.admin.generateLink({ type: 'signup', email, password })` → `properties.email_otp`      | No           |
| Password-reset code            | `auth.admin.generateLink({ type: 'recovery', email })` → `properties.email_otp`              | No           |
| Make reviews due now           | `from('review_items').update({ due_on: today }).eq('user_id', id)` (secret key bypasses RLS) | —            |
| Cleanup                        | `auth.admin.deleteUser(id)`; cascades to `profiles` and every learner table                  | —            |

Test emails use `e2e+<run>-<n>@sindhi-learning.test` (reserved TLD, can never be delivered).
A sweeper deletes leftover `@sindhi-learning.test` users older than 1 hour at the start of each
run, so a crashed run never leaves data behind for long.

**Guardrail:** hosted Supabase is the future production database. Both suites refuse to run
unless `E2E_ALLOW_HOSTED=1` is set, and only touch users on the test domain. Not part of
`pnpm check`.

## Deliverables

### 1. Test harness (`src/test/admin.ts`, Node only)

- `adminClient()`: reads `VITE_SUPABASE_URL` + `SUPABASE_SECRET_KEY`, throws a clear message if
  missing. Lint rule / import check: never imported from `src/` app code.
- `createConfirmedUser()`, `signupCode(email, password)`, `recoveryCode(email)`,
  `makeReviewsDue(userId)`, `deleteUser(id)`, `sweepTestUsers()`.

### 2. Integration tests (`src/**/*.int.test.ts`, Vitest, Node)

Run the real `createAuthApi` / `createProgressApi` / `createLessonApi` against hosted.

| Area     | Cases                                                                                                                                                                                                                                         |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth     | log in; wrong password → typed error; email is case-insensitive; profile row created by trigger; sign-up code verifies and signs in; reset code sets a new password; weak password rejected; already-registered detected (empty `identities`) |
| Progress | `complete_lesson` awards XP and streak; same `completion_id` twice awards once; lesson items enrolled for review                                                                                                                              |
| Review   | due items returned after `makeReviewsDue`; `complete_review` moves boxes and is idempotent                                                                                                                                                    |
| RLS      | a second user can't read the first user's progress or review items                                                                                                                                                                            |

### 3. Browser smoke test (`e2e/*.spec.ts`, Playwright, Chromium)

1. **Learner journey:** confirmed user logs in → onboarding (Devanagari, Hindi, heritage) →
   Home shows the path → first lesson (`letters-a-th`) played to the end → XP and streak shown →
   reload keeps the session → log out → `/home` redirects to `/login`.
2. **Review:** same user, `makeReviewsDue` → Home card shows "N items to review" → review played →
   Home shows "All caught up".
3. **Sign-up with code** (skips itself until hosted sends 6-digit codes): create an
   unconfirmed user with `generateLink`, open `/verify` directly, enter email and code, land on
   onboarding. Signing up or logging in through the UI would send a real email, so neither is
   used.

Deterministic answers: `page.addInitScript` pins `Math.random`, and the test rebuilds the same plan
in Node with `buildLessonPlan` / `buildReviewPlan` from the content the RPC returns (same trick as
`progressFlow.test.tsx`). A shared driver answers each step by its accessible name.

### 4. Config and scripts

- Restore `playwright.config.ts` (web server `pnpm dev`, reuse existing, trace on failure),
  `vitest.integration.config.ts` (Node env, loads `.env.local`, serial, 30 s timeout) and
  `tsconfig.integration.json`; drop the Mailpit reference.
- `pnpm add -D @playwright/test` and `pnpm exec playwright install chromium`.
- Scripts: `test:int`, `test:e2e`, both guarded by `E2E_ALLOW_HOSTED`.
- `.gitignore`: `playwright-report`, `test-results` (already there).

### 5. CI (GitHub Actions)

- `ci.yml` on every push / PR: `pnpm install --frozen-lockfile` + `pnpm check` + `uv run pytest`
  for `tools/tts`. No secrets needed.
- Integration and e2e stay local-only until a separate dev Supabase project exists (Roadmap);
  running them in CI would put a production secret key in GitHub. Open question below.

### 6. Docs

README "Testing" section (what runs where, the guard variable, cleanup); spec §3 Testing updated.

## Order of work

1. Harness + sweeper + guard. Prove create/delete round trip.
2. Auth integration tests.
3. Progress, review and RLS integration tests.
4. Playwright config + learner journey.
5. Review journey; sign-up journey behind a skip until the OTP length is fixed.
6. CI workflow for `pnpm check` + pytest.
7. Docs, `pnpm check`, ask before running suites against hosted.

## Dependencies and risks

| Item                                            | Type                        | Mitigation                                                                                         |
| ----------------------------------------------- | --------------------------- | -------------------------------------------------------------------------------------------------- |
| `SUPABASE_SECRET_KEY` missing from `.env.local` | Blocker for steps 1–5       | User adds it; harness fails fast with instructions                                                 |
| Hosted OTP length is 8; UI accepts 6            | Blocks sign-up journey only | Needs `project_admin_write` + `pnpm auth:push`; journey skipped until then                         |
| Tests write to the future production DB         | Risk                        | Guard variable, test-only domain, cascade delete, sweeper; move to a dev project before real users |
| Auth rate limits on sign-in from many tests     | Risk                        | Serial runs, few users per run, reuse one user per file                                            |
| Real course content changes break the journey   | Volatility                  | Journey derives answers from fetched content, not hard-coded text                                  |

## Done when

- `pnpm test:int` and `pnpm test:e2e` pass locally against hosted, and leave no test users behind.
- CI runs `pnpm check` and pytest on every push.
- README and spec describe how to run them.
