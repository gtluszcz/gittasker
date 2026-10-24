import express from 'express'

// `webRoot`: a built web app (`packages/web/dist/<target>`) to serve at `/`;
// without it, only the API is served.
export function createApp(webRoot: string | undefined) {
  const app = express()

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true })
  })

  if (webRoot !== undefined) app.use(express.static(webRoot))

  return app
}
