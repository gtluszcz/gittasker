import { createLogger, defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// The page always talks to its own address. In dev it comes from Vite, so
// Vite forwards the server's paths to the `@monorepo/server`.
const serverUrl = `http://localhost:${process.env['SERVER_PORT'] ?? '3000'}`

// Vite logs every proxy error with a stack trace. Two kinds are expected in
// dev and get shorter output:
// - The server is down (e.g. Electron restarting): the page retries every
//   second, so say it once, until a connection gets through again.
// - A peer drops a proxied socket (e.g. Electron quitting with the page and
//   the server in it): harmless, the page reconnects. Not logged.
// Anything else keeps Vite's full output.
const logger = createLogger()
const logError = logger.error.bind(logger)
let reportedServerDown = false

logger.error = (message, options) => {
  const code = (options?.error as { code?: unknown } | undefined)?.code
  if (message.includes('proxy') && code === 'ECONNREFUSED') {
    if (!reportedServerDown) {
      reportedServerDown = true
      logger.warn(`Server at ${serverUrl} is not reachable, retrying`, {
        timestamp: true,
      })
    }
    return
  }
  if (
    message.includes('ws proxy') &&
    (code === 'EPIPE' || code === 'ECONNRESET')
  )
    return
  logError(message, options)
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  customLogger: logger,
  server: {
    proxy: {
      '/api': serverUrl,
      '/ws': {
        target: serverUrl,
        ws: true,
        configure: (proxy) => {
          proxy.on('open', () => {
            if (reportedServerDown) {
              logger.info(`Server at ${serverUrl} is reachable again`, {
                timestamp: true,
              })
            }
            reportedServerDown = false
          })
        },
      },
    },
  },
})
