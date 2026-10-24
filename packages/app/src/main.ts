import { join } from 'node:path'
import { app, BrowserWindow } from 'electron'
import { startServer } from '@monorepo/server/src/server'

const requestedPort = Number(process.env['SERVER_PORT'] ?? 3000)
const projectPath = process.env['PROJECT_PATH'] ?? process.cwd()

// `__dirname` is `packages/app/dist` once bundled.
const webRoot = join(__dirname, '../../web/dist/electron')
// Bundled next to `main.cjs` from `src/preload.electron.ts`.
const preload = join(__dirname, 'preload.electron.cjs')
// Set by the `dev` script to the web's Vite dev server, for hot reload.
const rendererUrl = process.env['RENDERER_URL']

function createWindow(serverPort: number) {
  const window = new BrowserWindow({
    width: 1000,
    height: 700,
    webPreferences: { preload },
  })
  void window.loadURL(rendererUrl ?? `http://localhost:${String(serverPort)}/`)
}

void app.whenReady().then(async () => {
  const server = await startServer({
    port: requestedPort,
    projectPath,
    webRoot,
  })
  app.on('will-quit', () => {
    server.close()
  })

  createWindow(server.port)

  // macOS: re-create the window when the dock icon is clicked.
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow(server.port)
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
