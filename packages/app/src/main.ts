import { join } from 'node:path'
import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  ipcMain,
  shell,
  utilityProcess,
} from 'electron'
import type { OpenDialogOptions } from 'electron'
import type { ServerOptions } from '@monorepo/server/src/server'
import { createDashboardStore } from '@monorepo/app/src/dashboardStore'
import { IpcChannel } from '@monorepo/app/src/ipc'
import { checkOpenPath } from '@monorepo/app/src/openPath'
import type {
  MainToServerMessage,
  ServerToMainMessage,
} from '@monorepo/app/src/serverProcess'

// `__dirname` is `packages/app/dist` once bundled.
// Bundled next to `main.cjs` from `src/server.electron.ts`.
const serverEntry = join(__dirname, 'server.cjs')
// Bundled next to `main.cjs` from `src/preload.electron.ts`.
const preload = join(__dirname, 'preload.electron.cjs')
// Set by the `dev` script to the web's Vite dev server, for hot reload.
const rendererUrl = process.env['RENDERER_URL']

// Whether `url` is an absolute URL with one of `protocols` (e.g. `https:`).
function hasProtocol(url: string, protocols: string[]): boolean {
  try {
    return protocols.includes(new URL(url).protocol)
  } catch {
    return false
  }
}

function createWindow(serverPort: number) {
  const window = new BrowserWindow({
    width: 1000,
    height: 700,
    webPreferences: { preload },
  })
  // No page ever opens a new app window (`target="_blank"`, `window.open`):
  // web links go to the system browser instead, anything else is dropped.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (hasProtocol(url, ['http:', 'https:'])) void shell.openExternal(url)
    return { action: 'deny' }
  })
  void window.loadURL(rendererUrl ?? `http://localhost:${String(serverPort)}/`)
}

// Starts the server in a utility process; resolves with its actual port once
// it's listening. Stopped when the app quits.
function forkServer(options: ServerOptions): Promise<number> {
  const server = utilityProcess.fork(serverEntry, [], {
    serviceName: 'gittasker server',
  })
  // Set when we stop the server ourselves, so its exit isn't logged.
  let stopping = false
  const stop = () => {
    stopping = true
    server.kill()
  }
  app.on('will-quit', stop)

  const start: MainToServerMessage = { type: 'start', options }
  server.postMessage(start)

  return new Promise((resolve, reject) => {
    server.on('message', (message: ServerToMainMessage) => {
      if (message.type === 'ready') {
        resolve(message.port)
      } else {
        stop()
        reject(new Error(`Server failed to start: ${message.message}`))
      }
    })
    server.on('exit', (code) => {
      if (stopping) return
      // Before `ready`, this fails the start; after it, it's only logged
      // (restarting it or showing it in the UI isn't done yet).
      console.error(`Server process exited (code ${String(code)})`)
      reject(new Error('Server process exited before it was ready'))
    })
  })
}

// `window.native.pickFolder()`: the native folder picker, attached to the
// window that asked. Resolves with the chosen path, or `null` if cancelled.
ipcMain.handle(IpcChannel.pickFolder, async (event) => {
  const options: OpenDialogOptions = { properties: ['openDirectory'] }
  const window = BrowserWindow.fromWebContents(event.sender)
  const result = await (window === null
    ? dialog.showOpenDialog(options)
    : dialog.showOpenDialog(window, options))
  return result.canceled ? null : (result.filePaths[0] ?? null)
})

// `window.native.openExternal(url)`: the system's default browser (or mail
// app). Only `http:`, `https:` and `mailto:`, so a page can't open files or
// other apps' custom protocols through it.
ipcMain.handle(IpcChannel.openExternal, async (_event, url: unknown) => {
  if (
    typeof url !== 'string' ||
    !hasProtocol(url, ['http:', 'https:', 'mailto:'])
  ) {
    throw new Error(`Not an http, https or mailto URL: ${String(url)}`)
  }
  await shell.openExternal(url)
})

// `window.native.openPath(path)`: a file of a stored project's worktree, in
// the system's default app for it. `checkOpenPath` refuses anything else
// (folders, apps, executables, scripts, files outside the projects), so a
// page can't run a program through this.
ipcMain.handle(IpcChannel.openPath, async (_event, path: unknown) => {
  const file = await checkOpenPath(path, app.getPath('userData'))
  // `shell.openPath` resolves with an error message instead of rejecting
  const error = await shell.openPath(file)
  if (error !== '') throw new Error(`Couldn't open ${file}: ${error}`)
})

// `window.native.copyToClipboard(text)`: plain text on the system
// clipboard
ipcMain.handle(IpcChannel.copyToClipboard, async (_event, text: unknown) => {
  if (typeof text !== 'string') {
    throw new Error(`Not a text to copy: ${String(text)}`)
  }
  await clipboard.writeText(text)
})

// `window.native.readDashboard` and `writeDashboard`: the page's dashboard
// setups, a file per project in the data folder. The store checks what the
// page sends, and a file's path is built only from a checked project id.
const dashboards = createDashboardStore(app.getPath('userData'))
ipcMain.handle(IpcChannel.readDashboard, (_event, projectId: unknown) =>
  dashboards.read(projectId)
)
ipcMain.handle(
  IpcChannel.writeDashboard,
  (_event, projectId: unknown, setup: unknown) =>
    dashboards.write(projectId, setup).then(
      () => null,
      (error: unknown) =>
        error instanceof Error ? error.message : String(error)
    )
)

// The window saves as it closes, so quitting waits for that write to finish
let dashboardsSaved = false
app.on('will-quit', (event) => {
  if (dashboardsSaved) return
  event.preventDefault()
  void dashboards.settled().then(() => {
    dashboardsSaved = true
    // Not straight away: with nothing to wait for this runs while Electron
    // is still calling off this quit, and it would ignore a new one
    setImmediate(() => {
      app.quit()
    })
  })
})

void app.whenReady().then(async () => {
  let serverPort: number
  try {
    serverPort = await forkServer({
      port: Number(process.env['SERVER_PORT'] ?? 3000),
      // Packaged, electron-builder copies the web build to `Resources/web`.
      webRoot: app.isPackaged
        ? join(process.resourcesPath, 'web')
        : join(__dirname, '../../web/dist/electron'),
      dataDir: app.getPath('userData'),
    })
  } catch (error) {
    console.error(error)
    app.quit()
    return
  }

  createWindow(serverPort)

  // macOS: re-create the window when the dock icon is clicked.
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow(serverPort)
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
