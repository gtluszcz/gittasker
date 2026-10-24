import type { ServerOptions } from '@monorepo/server/src/server'

// The messages between `main.ts` and the server's utility process
// (`server.electron.ts`), typed here so the compiler checks both sides.

// From `main.ts` to the server: sent once, right after the fork.
export type MainToServerMessage = { type: 'start'; options: ServerOptions }

// From the server to `main.ts`.
export type ServerToMainMessage =
  // Listening; `port` is the one actually listened on.
  | { type: 'ready'; port: number }
  // Couldn't start (e.g. the port is taken); `main.ts` then stops the process.
  | { type: 'error'; message: string }
