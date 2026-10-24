import { contextBridge } from 'electron'
import type { Native } from '@monorepo/web/src/native'

// The Electron side of `window.native` (see `packages/web/src/native.ts`).
// Runs in every window before the page's scripts.
const native: Native = { target: 'electron' }

contextBridge.exposeInMainWorld('native', native)
