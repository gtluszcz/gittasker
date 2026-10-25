import type { Native } from '@monorepo/web/src/native'

// Loaded by `index.html` before the app, only in the browser build.
const native: Native = {
  target: 'browser',
  // The user types or pastes the path. The browser's own folder picker
  // (`showDirectoryPicker`) never reveals a folder's absolute path, and the
  // server needs one.
  pickFolder: () => {
    const path = window.prompt('Path of a folder in a git repository:')?.trim()
    return Promise.resolve(path === undefined || path === '' ? null : path)
  },
  openExternal: (url) => {
    window.open(url, '_blank', 'noopener,noreferrer')
    return Promise.resolve()
  },
  // A browser can't open local files
  openPath: null,
}

window.native = native
