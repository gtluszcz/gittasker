declare global {
  // Must be interfaces to merge with Vite's `ImportMetaEnv` and the DOM's
  // `Window`.
  /* eslint-disable @typescript-eslint/consistent-type-definitions */
  interface ImportMetaEnv {
    readonly VITE_SERVER_HOST: string
    readonly VITE_SERVER_PORT: string
  }

  interface Window {
    // Set by the Electron app's preload script; absent in a regular browser.
    readonly server?: { host: string; port: number }
  }
  /* eslint-enable @typescript-eslint/consistent-type-definitions */
}

export {}
