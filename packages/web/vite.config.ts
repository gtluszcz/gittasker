import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// The page always talks to its own address. In dev it comes from Vite, so
// Vite forwards the server's paths to the `@monorepo/server`.
const serverUrl = `http://localhost:${process.env['SERVER_PORT'] ?? '3000'}`

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api': serverUrl,
      '/ws': { target: serverUrl, ws: true },
    },
  },
})
