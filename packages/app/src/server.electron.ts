import { startServer } from '@monorepo/server/src/server'
import type {
  MainToServerMessage,
  ServerToMainMessage,
} from '@monorepo/app/src/serverProcess'

// The server's entry in Electron: runs in a utility process forked by
// `main.ts` (bundled to `dist/server.cjs`). `main.ts` sends the options as
// the first message; this reports back over `process.parentPort`.

const { parentPort } = process

function send(message: ServerToMainMessage) {
  parentPort.postMessage(message)
}

parentPort.once('message', ({ data }: { data: MainToServerMessage }) => {
  startServer(data.options).then(
    (server) => {
      send({ type: 'ready', port: server.port })
    },
    (error: unknown) => {
      // `main.ts` stops this process when it gets this. Exiting here could
      // drop the message before it's delivered.
      send({ type: 'error', message: String(error) })
    }
  )
})
