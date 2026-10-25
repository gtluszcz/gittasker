---
title: Open links in the system browser with window.native.openExternal
version: 4
status: finished
updatedAt: 2026-10-25T14:16:29.326Z
summary: >-
  `window.native.openExternal(url)` added: Electron opens `http:`/`https:`/
  `mailto:` URLs in the system's default browser (`shell.openExternal` over
  the `native:openExternal` IPC channel, other protocols rejected), the
  browser build in a new tab. Task-body links in `Markdown.tsx` use it,
  relative links are plain text, and every Electron window's
  `setWindowOpenHandler` denies new app windows.
areas: [web, app]
related: [Co5BnM6xPicm38k8BWrO0, DjMmzB1LTir1i0YTRgKee]
pr: 19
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

## Report

### Summary

Done as defined. `window.native.openExternal(url)` exists in both hosts,
task-body links open through it, and Electron never opens a new app
window. Checks pass and the bundles build; the click in the running
Electron app was not tried by hand, so it's worth a manual check.

### What was done

- `packages/web/src/native.ts`: `openExternal: (url: string) =>
  Promise<void>` in `Native`.
- `packages/web/src/preload/browser.ts`: `window.open(url, '_blank',
  'noopener,noreferrer')`.
- `packages/app/src/ipc.ts`: `IpcChannel.openExternal`
  (`native:openExternal`); `packages/app/src/preload.electron.ts` invokes
  it with the URL.
- `packages/app/src/main.ts`: `ipcMain.handle(IpcChannel.openExternal, …)`
  checks the URL (a string, absolute, `http:`/`https:`/`mailto:`, via a
  small `hasProtocol` helper using `new URL`), throws otherwise, then
  awaits `shell.openExternal`. `createWindow` sets
  `webContents.setWindowOpenHandler`: always `{ action: 'deny' }`, and
  `http:`/`https:` URLs go to `shell.openExternal`.
- `packages/web/src/components/Markdown.tsx`: the `a` component renders
  absolute `http:`/`https:`/`mailto:` links as `<a href target="_blank"
  rel="noreferrer">` whose click calls `preventDefault()` and
  `window.native.openExternal(href)` (a rejection is logged to the
  console); every other link is a plain `<span>` with its text.
- `AGENTS.md`: the `window.native` note describes `openExternal`, the
  plain-text rule for other links and the window-open safety net (only
  that bullet changed).
- Checks: `yarn lint`, `yarn test`, `npx tsc -p tsconfig.app.json
  --noEmit` in `packages/web`, plus `build:main` and `build:browser`
  build cleanly.

### Decisions

- Kept `target="_blank"` on external links: clicks (with or without
  modifiers) go through `openExternal`, but a middle click fires no
  `click` and gets the default; in Electron that hits the window-open
  handler, which sends it to the system browser anyway.
- The protocol list is duplicated in `main.ts` and `Markdown.tsx` rather
  than shared: `native.ts` is types only, and the main process must check
  on its own anyway (it can't trust the page).
- GFM footnote links (`#user-content-fn-…`) become plain text too, by the
  "`#anchors` are plain text" rule.

### Follow-ups

- Make repo-relative links in task bodies useful (open the file), and link
  the dialog's PR row to GitHub through `openExternal` (both out of scope
  here).
