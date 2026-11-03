// IPC channels between the preload and the main process, named once here.
// Electron-only `window.native` functions go through these: the preload
// calls `ipcRenderer.invoke(channel)` and `main.ts` answers with
// `ipcMain.handle(channel, …)`.
export const IpcChannel = {
  // `window.native.pickFolder()`: resolves with a path or `null`
  pickFolder: 'native:pickFolder',
  // `window.native.openExternal(url)`: resolves once the URL is handed to
  // the system, rejects for a URL it won't open
  openExternal: 'native:openExternal',
  // `window.native.openPath(path)`: resolves once the file is opened,
  // rejects for a path it won't open (`openPath.ts` has the checks)
  openPath: 'native:openPath',
  // `window.native.copyToClipboard(text)`: resolves once the text is on
  // the clipboard, rejects for anything but a string
  copyToClipboard: 'native:copyToClipboard',
} as const
