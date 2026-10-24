import type { Native } from '@monorepo/web/src/native'

// Loaded by `index.html` before the app, only in the browser build.
const native: Native = { target: 'browser' }

window.native = native
