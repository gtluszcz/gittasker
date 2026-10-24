import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { ViteEjsPlugin } from 'vite-plugin-ejs'

// The host the web is built for. `index.html` adds the browser preload only
// for `browser`; in Electron, the app's preload provides `window.native`.
// Vitest (which loads this file through `vitest.config.ts`) never renders
// `index.html`, so tests don't need a target.
const targets = ['browser', 'electron']
const target =
  process.env['WEB_TARGET'] ??
  (process.env['VITEST'] === undefined ? undefined : 'browser')
if (target === undefined || !targets.includes(target)) {
  throw new Error(
    `WEB_TARGET must be one of: ${targets.join(', ')} (got: ${target ?? 'unset'})`
  )
}

// The page always talks to its own address. In dev it comes from Vite, so
// Vite forwards the server's paths to the `@monorepo/server`.
const serverUrl = `http://localhost:${process.env['SERVER_PORT'] ?? '3000'}`

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), ViteEjsPlugin({ target })],
  build: { outDir: `dist/${target}` },
  server: {
    proxy: {
      '/api': serverUrl,
      '/ws': { target: serverUrl, ws: true },
    },
  },
})
