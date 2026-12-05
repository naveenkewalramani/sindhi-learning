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
    include: ['src/**/*.test.{ts,tsx}'],
    exclude: ['src/**/*.int.test.ts', 'node_modules/**'],
  },
})
