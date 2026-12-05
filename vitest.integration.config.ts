import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

// Integration tests hit the local Supabase stack (`pnpm db:start`).
// Vitest skips .env.local in test mode, so load the development env explicitly.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.int.test.ts'],
    env: loadEnv('development', process.cwd(), ''),
    testTimeout: 30_000,
    fileParallelism: false,
  },
})
