import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

// Integration tests run the real API modules against hosted Supabase.
// Opt-in only (E2E_ALLOW_HOSTED=1): they create and delete test users. See docs/plans/phase-9-e2e.md.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/integration/**/*.int.test.ts'],
    // Vitest skips .env.local outside development mode, so load it explicitly.
    env: loadEnv('development', process.cwd(), ''),
    globalSetup: ['tests/integration/globalSetup.ts'],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    // One file at a time keeps us well under the Auth rate limits.
    fileParallelism: false,
  },
})
