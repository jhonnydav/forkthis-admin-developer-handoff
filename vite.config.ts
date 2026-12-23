// `defineConfig` comes from vitest/config, not vite — vite's own does not
// accept the `test` key and typecheck fails if you import it from there.
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  server: { proxy: { '/api/studio/generate': 'http://127.0.0.1:8766' } },
  plugins: [react(), tailwindcss()],
  resolve: {
    // node_modules is a symlink to node_modules.nosync (kept out of iCloud).
    // Without this, Vite resolves to the .nosync real path, stops treating
    // packages as deps, and CJS imports (e.g. cookie via react-router) break.
    preserveSymlinks: true,
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    globals: true,
    exclude: ['**/node_modules/**', '**/node_modules.nosync/**', '**/dist/**', 'prompt-system/**'], // prompt-system runs with `node --test`
  },
})
