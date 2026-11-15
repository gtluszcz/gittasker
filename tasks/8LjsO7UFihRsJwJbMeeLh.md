---
title: Distribute the app and its updates through an S3 bucket
version: 8
type: feature
status: backlog
updatedAt: 2026-11-15T10:28:24.105Z
createdAt: 2026-11-15T10:24:36.584Z
summary: >-
  Publish each built version of the desktop app to an S3 bucket (the user
  provides its details), and have the installed app find and download
  newer versions from it by itself. While a downloaded update waits for a
  restart, the top bar says "Restart to install the update" in yellow.
  The app is signed with the user's Developer ID certificate instead of
  ad-hoc.
areas: [app, web, repo]
blockedBy: []
---

## Definition

### Goal

Today a new version of the desktop app reaches people by hand: someone
builds the `.dmg` and passes it on. The user wants the app distributed
through an S3 bucket: each built version is published there, and an
installed app updates itself from it, telling the user when an update is
ready to install.

### Context

- The app is packaged as a macOS `.dmg` only, ad-hoc signed, with no
  Apple Developer ID and no notarization. The version is the app
  package's, and "Building a version" in `AGENTS.md` has the steps the
  user set for every build (bump, commit, tag, push, package).
- **The bucket's details come from the user** ("i will provide bucket
  details"): its name, region, whether its files are publicly readable,
  and how a build gets the credentials to upload. Ask for them before
  starting; nothing in this task can be checked without them. Never
  commit credentials. Still open, to ask the user: how an installed app
  reads the bucket to update itself. An app on another person's machine
  has no AWS profile unless they set one up, so either the update files
  are publicly readable, or every user of the app signs in to AWS too.
- **Signing:** macOS's built-in update mechanism for Electron apps
  checks that an update is signed like the running app, which an ad-hoc
  signature isn't expected to pass, so the app moves to the user's
  Developer ID certificate (User's decisions). The certificate is in the
  user's hands: ask them how the build reaches it (their keychain, or a
  file and password given to the build) before starting. An app already
  installed from an ad-hoc build can't update itself to the first signed
  version: it's replaced by hand once.
- The web page reaches host features only through `window.native`, which
  each host fills in; the page is also served to plain browsers, where
  there is no app to update.
- The theme has no yellow colour token yet.

### User's decisions

- "we also should add a task about distributing the app through s3
  bucket, i will provide bucket details."
- "When an update is pending the app should say in yellow text on the
  top bar 'Restart to install the update'."
- Setting it up is done together with the user: "when we get to doing
  this task you will need to guide me how to set all this up. the
  certificate etc." So whoever works on the task gives the user
  step-by-step instructions for everything only they can do (the
  certificate and how the build finds it, the bucket, the AWS profile,
  notarization if wanted), waits for them, and checks each step worked
  before building on it. A worker agent passes the steps to the user
  through its orchestrator.
- AWS access: "We will be using s3 bucket with and authorizing with AWS
  profile and device credentials." So a build uploads with the
  credentials of a named AWS profile on the user's machine, signed in
  from the device (the orchestrator's reading: a profile the user logs
  into from the terminal, such as AWS SSO's device sign-in; confirm with
  the user which). No access keys are stored in the repo or in the app.
- Signing: "i do have a developer id certificate we can use that". So
  the packaged app is signed with the user's Developer ID certificate,
  no longer ad-hoc.

### Behaviour

- **Signing:** a built app is signed with the user's Developer ID
  certificate, so macOS accepts its updates. My default: it's notarized
  too, so a freshly downloaded copy opens without macOS's warning about
  an unidentified developer; that needs the user's Apple account
  credentials for the build, so ask the user before setting it up, and
  leave it out if they say no.
- **Publishing:** building a version also puts what's needed to install
  and to update that version in the bucket, so the bucket always holds
  the latest version, and a person can download and install the app from
  it. The steps of "Building a version" say when and how it's uploaded
  (my default: uploading is part of that flow, after the build, and
  needs no separate approval beyond the user asking for a build).
- **Finding updates:** the packaged app checks the bucket for a newer
  version when it starts and from time to time while it runs (my
  default: every hour), and downloads one in the background, without
  asking and without interrupting work. An app run in development never
  checks.
- **The notice:** once a newer version is downloaded and waits for a
  restart, the top bar shows "Restart to install the update" in yellow
  text, on every page (welcome and project) and in every window, until
  the app is restarted. It's readable in the light and the dark theme,
  and gives way like the bar's other content in a narrow window without
  pushing the theme picker out. Nothing is shown while checking or
  downloading, or when there's no update.
- **Installing:** the update is installed when the app is quit and
  opened again. My default: the notice is also a button, and a click
  restarts the app and installs the update (the dashboard setup is saved
  first, as on any quit); say so in the report if the user should
  confirm it.
- **Failures are quiet:** no network, an unreachable bucket or a broken
  download are logged and tried again at the next check; the app works
  as before and shows no error.
- In a browser (the standalone server) there is no notice and nothing
  checks for updates.

### Out of scope

- Windows and Linux builds.
- Release notes, a "check for updates" menu item, choosing when to
  download, update channels (beta), rollbacks.
- Automating builds in CI.

### Docs

- `AGENTS.md`: packaging and "Building a version" (the upload, the
  bucket, signing, where credentials and the certificate come from), how the app updates itself, the
  notice in the top bar, and the new `window.native` part if there is
  one. `README.md` if it describes installing the app.

### Done when

- A built app is signed with the Developer ID certificate (checked with
  `codesign`).
- The user was guided through the setup, and the docs have the steps, so
  it can be repeated on another machine.
- After building a version, the bucket holds it, and the app can be
  downloaded from the bucket and installed.
- An installed older version, left running, downloads the newer one and
  shows "Restart to install the update" in yellow in the top bar; after a
  restart it runs the new version and the notice is gone. Checked with
  two real builds.
- A build with an expired or missing AWS sign-in fails with a message
  saying to sign in, before anything is uploaded.
- With no network the app starts and works with no error shown.
- The browser build shows no notice.
- New logic has tests; `yarn lint` and `yarn test` pass.
