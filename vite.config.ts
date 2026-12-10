import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Auth redirect URLs in supabase/config.jsonc assume this exact port.
    port: 5173,
    strictPort: true,
  },
  build: {
    // Spec §3 budget is 200 KB *gzipped*; Vite warns on minified size (~3x gzip).
    chunkSizeWarningLimit: 600,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // Hosted integration (*.int.test.ts) and Playwright (e2e/) suites have their own configs.
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.ts'],
    exclude: ['**/node_modules/**', 'tests/**/*.int.test.ts'],
  },
})
