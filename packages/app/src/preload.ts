import { contextBridge } from 'electron'

// The main process passes the server port as `--server-port=<port>`, see
// `additionalArguments` in `main.ts`.
const portArg = process.argv.find((arg) => arg.startsWith('--server-port='))

contextBridge.exposeInMainWorld('server', {
  host: 'localhost',
  port: Number(portArg?.split('=')[1]),
})
