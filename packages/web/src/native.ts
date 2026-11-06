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
  // Opens a file of a project's worktree (an absolute path) in the system's
  // default app for it. Electron only; `null` in the browser build, which
  // can't open local files, so the web shows plain text instead. Electron's
  // main process opens only a regular, non-executable file inside a
  // worktree of a stored project, never a folder, app or script, and
  // rejects anything else
  openPath: ((path: string) => Promise<void>) | null
  // Puts `text` on the system clipboard (plain text). Resolves once it's
  // there, rejects if it couldn't be copied. Electron writes it from the
  // main process, the browser build with the Clipboard API (which needs a
  // secure context, e.g. `localhost`, and a click to copy from)
  copyToClipboard: (text: string) => Promise<void>
  // The dashboard setup stored for a project, or `null` if there's none.
  // Text, whose form only the web knows (`dashboardSetup/`): Electron keeps
  // it in a file of its own in its data folder, the browser build in a
  // localStorage key of its own. The project id is the only key: Electron's
  // main process takes nothing but a project id, and rejects anything else
  readDashboard: (projectId: string) => Promise<string | null>
  // Stores a project's dashboard setup in place of the one it has, or
  // removes it (`null`). Resolves once it's stored; a call made while the
  // page is being left is still carried out. Each host first checks what
  // it would overwrite, in one step with the write (`storedProblem`): if
  // that's damaged or from a newer version it rejects with the reason, for
  // the user, leaving it as it is. Removing always removes. Electron's main
  // process also rejects anything but a JSON object of a sensible size
  writeDashboard: (projectId: string, setup: string | null) => Promise<void>
}

declare global {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
  interface Window {
    native: Native
  }
}
