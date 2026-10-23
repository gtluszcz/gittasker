import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  // Relative asset paths, so the build also works when loaded from `file://`
  // (e.g. by the Electron app).
  base: './',
  plugins: [react(), tailwindcss()],
})
