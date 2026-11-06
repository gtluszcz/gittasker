import { contextBridge, ipcRenderer } from 'electron'
import type { Native } from '@monorepo/web/src/native'
import { IpcChannel } from '@monorepo/app/src/ipc'

// The Electron side of `window.native` (see `packages/web/src/native.ts`).
// Runs in every window before the page's scripts. Anything that needs the
// main process goes over IPC (channels in `ipc.ts`).
const native: Native = {
  target: 'electron',
  pickFolder: () =>
    ipcRenderer.invoke(IpcChannel.pickFolder) as Promise<string | null>,
  openExternal: (url) =>
    ipcRenderer.invoke(IpcChannel.openExternal, url) as Promise<void>,
  openPath: (path) =>
    ipcRenderer.invoke(IpcChannel.openPath, path) as Promise<void>,
  // Electron's `clipboard` isn't available to a sandboxed preload, so the
  // main process writes it
  copyToClipboard: (text) =>
    ipcRenderer.invoke(IpcChannel.copyToClipboard, text) as Promise<void>,
  readDashboard: (projectId) =>
    ipcRenderer.invoke(IpcChannel.readDashboard, projectId) as Promise<
      string | null
    >,
  writeDashboard: async (projectId, setup) => {
    const failure = (await ipcRenderer.invoke(
      IpcChannel.writeDashboard,
      projectId,
      setup
    )) as string | null
    if (failure !== null) throw new Error(failure)
  },
}

contextBridge.exposeInMainWorld('native', native)
