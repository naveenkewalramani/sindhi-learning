# Sindhi Learning

Duolingo-style desktop web app for learning Sindhi, in Perso-Arabic or Devanagari script,
with English or Hindi as the support language.

Design: [`docs/specs/2026-12-04-sindhi-learning-design.md`](docs/specs/2026-12-04-sindhi-learning-design.md)

## Prerequisites

- Node 24+, pnpm
- Docker (for local Supabase)

## Quick start

```bash
pnpm install
pnpm db:start                 # starts local Supabase; prints API_URL + PUBLISHABLE_KEY
cp .env.example .env.local    # paste PUBLISHABLE_KEY printed above
pnpm dev                      # http://localhost:5173
```

## Scripts

| Command                     | What it does                              |
| --------------------------- | ----------------------------------------- |
| `pnpm dev`                  | Vite dev server on port 5173              |
| `pnpm build`                | Typecheck + production build              |
| `pnpm check`                | Typecheck, lint, format check, unit tests |
| `pnpm test`                 | Vitest unit tests                         |
| `pnpm db:start` / `db:stop` | Local Supabase stack                      |
| `pnpm db:reset`             | Re-apply migrations + seed to local DB    |
| `pnpm db:test`              | pgTAP tests (RLS, database functions)     |
| `pnpm test:int`             | Auth integration tests vs local Supabase  |
| `pnpm test:e2e`             | Playwright browser smoke test             |
| `pnpm db:types`             | Regenerate TypeScript types from schema   |

## Trying it locally

Emails (confirmation and reset codes) don't leave your machine: open **Mailpit** at
http://127.0.0.1:54324 to read them. Supabase Studio (tables, users) is at http://127.0.0.1:54323.

## Security

Only the **publishable** key goes in `VITE_*` env vars. The `service_role` key is used only by
offline tools (e.g. `tools/tts`) and must never be committed or shipped to the browser.
The app refuses to start if it detects a service_role key in its env.
