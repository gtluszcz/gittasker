// `window.native`: the web's one interface to features that differ between
// hosts. Each host fills it in before the app runs: the Electron preload
// (`packages/app/src/preload.electron.ts`) or the browser preload
// (`packages/web/src/preload/browser.ts`). The web never checks which host it
// runs in; it only uses `window.native`. Types only: the web must not depend
// on Electron.
export type Native = {
  target: 'electron' | 'browser'
  // The absolute path of a folder the user chose, or `null` if cancelled
  pickFolder: () => Promise<string | null>
  // Opens an absolute `http:`, `https:` or `mailto:` URL outside the app:
  // Electron in the system's default browser (other protocols are
  // rejected), the browser build in a new tab
  openExternal: (url: string) => Promise<void>
}

declare global {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
  interface Window {
    native: Native
  }
}
