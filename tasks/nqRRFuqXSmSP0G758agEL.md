---
title: Open links in the system browser with window.native.openExternal
version: 4
status: backlog
updatedAt: 2026-10-25T12:37:50.303Z
summary: >-
  Add `openExternal(url)` to `window.native`: Electron opens the URL in the
  system's default browser (`shell.openExternal`, over IPC), the browser
  build in a new tab. Links in task bodies (`web/src/components/Markdown.tsx`)
  use it, so in Electron they no longer open a new app window.
areas: [web, app]
related: [Co5BnM6xPicm38k8BWrO0, DjMmzB1LTir1i0YTRgKee]
---

Links in a task body, shown in the task dialog (task
`Co5BnM6xPicm38k8BWrO0`), are rendered by
`packages/web/src/components/Markdown.tsx` with `target="_blank"`. In the
browser that opens a new tab, which is right; in Electron it opens a new
app window, which is wrong. Fix it through `window.native`, the web's one
interface to host-specific features (task `DjMmzB1LTir1i0YTRgKee`; see
`AGENTS.md`, "`window.native`").

**The user's request:** "the native module of ours should provide a
function called openExternal which would open either in safari in electron
or in new tab on browser". In Electron this means the system's default
browser (Safari on the user's Mac), via `shell.openExternal`, not a
hard-coded Safari (my reading).

**1. `openExternal` in `window.native`.** Add `openExternal: (url: string)
=> Promise<void>` to `Native` (`packages/web/src/native.ts`) and implement
it in both preloads, as `AGENTS.md` describes for new functions:

- **Electron:** a new channel in `IpcChannel` (`packages/app/src/ipc.ts`),
  `ipcRenderer.invoke(channel, url)` in
  `packages/app/src/preload.electron.ts`, and `ipcMain.handle(channel, …)`
  in `packages/app/src/main.ts` calling `shell.openExternal(url)`. The main
  process only opens `http:`, `https:` and `mailto:` URLs and rejects
  anything else (my default: a page must not be able to open `file:` or
  custom app protocols through this).
- **Browser** (`packages/web/src/preload/browser.ts`):
  `window.open(url, '_blank', 'noopener,noreferrer')`.

**2. Markdown links use it.** In `Markdown.tsx`, a click on a link with an
absolute `http:`, `https:` or `mailto:` URL calls
`window.native.openExternal(href)` and prevents the default. Keep the
`href` on the `<a>`, so hover shows the URL and the link is still a link
for the keyboard and screen readers. Other links (relative paths such as
repo files, `#anchors`, other protocols) are shown as plain text, not
clickable (my default; making repo-relative links useful is a follow-up).

**3. A safety net in Electron.** In `main.ts`, give every window a
`webContents.setWindowOpenHandler` that denies new app windows and passes
`http:`/`https:` URLs to `shell.openExternal`, so no stray `target="_blank"`
or `window.open` ever opens a new app window (my default).

**Out of scope:** linking the PR row in the dialog to GitHub, making
relative links in task bodies open repo files.

**Docs:** update `AGENTS.md`'s `window.native` note: it has `openExternal`
too, and what each host does.

Done when:

- `window.native.openExternal(url)` exists in both hosts: Electron opens
  the default browser, the browser build a new tab.
- Clicking an `https:` link in a task body in the Electron app opens the
  system browser and no new app window; in the browser build, a new tab.
- Relative links in task bodies are plain text.
- The Electron main process refuses URLs that aren't `http:`, `https:` or
  `mailto:`, and denies new app windows.
- `yarn lint`, `yarn test` and the web's type check
  (`npx tsc -p tsconfig.app.json --noEmit` in `packages/web`) pass.
