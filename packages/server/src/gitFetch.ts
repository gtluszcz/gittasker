import { execFile, spawn } from 'node:child_process'

// A fetch that takes longer is stopped and counts as failed
export const FETCH_TIMEOUT_MS = 30_000

// The most of git's output kept as a failure's reason
const MAX_REASON_LENGTH = 2000

export type GitFetchOptions = {
  timeoutMs?: number
  // Stops the fetch (it then rejects)
  signal?: AbortSignal
}

// Runs `git fetch --prune origin` in the repo at `cwd` (any folder of it):
// the remote-tracking branches follow the remote, those of branches deleted
// there go away. Nothing else of the repo changes: no working tree, no
// local branch, no index (as the remote's configured refspec maps them, so
// `refs/remotes/origin/*` unless the user changed it). Rejects with an
// `Error` whose message is why it failed: git's own output, or that it
// timed out or was stopped.
//
// **It never asks for anything.** A fetch that would need a password, a
// key's passphrase or a host key's approval fails instead:
// - no stdin, and `GIT_TERMINAL_PROMPT=0`: git doesn't prompt in a
//   terminal;
// - `GIT_ASKPASS` and `SSH_ASKPASS` empty, `core.askPass` emptied,
//   `SSH_ASKPASS_REQUIRE=never`: no askpass program opens a window;
// - ssh runs with `BatchMode=yes` (added to the user's own ssh command,
//   `GIT_SSH_COMMAND` or `core.sshCommand`, so their keys and options
//   still apply): no passphrase or host key question;
// - `GCM_INTERACTIVE=never`: Git Credential Manager, if it's the
//   credential helper, doesn't open its window either.
// Keys an ssh agent already holds, and stored credentials a helper gives
// without asking, still work.
export async function gitFetch(
  cwd: string,
  { timeoutMs = FETCH_TIMEOUT_MS, signal }: GitFetchOptions = {}
): Promise<void> {
  const sshCommand = await userSshCommand(cwd)
  signal?.throwIfAborted()

  await new Promise<void>((resolve, reject) => {
    const child = spawn(
      'git',
      [
        '-c',
        'core.askPass=',
        'fetch',
        '--prune',
        // Only this repo's remote: submodules have remotes of their own
        '--no-recurse-submodules',
        'origin',
      ],
      {
        cwd,
        env: {
          ...process.env,
          GIT_TERMINAL_PROMPT: '0',
          GIT_ASKPASS: '',
          SSH_ASKPASS: '',
          SSH_ASKPASS_REQUIRE: 'never',
          GIT_SSH_COMMAND: `${sshCommand} -o BatchMode=yes`,
          GCM_INTERACTIVE: 'never',
        },
        stdio: ['ignore', 'ignore', 'pipe'],
        // Its own process group, so stopping it also stops the ssh (or
        // other helper) it started, which would otherwise live on
        detached: true,
      }
    )

    let stderr = ''
    child.stderr.setEncoding('utf8')
    child.stderr.on('data', (chunk: string) => {
      if (stderr.length < MAX_REASON_LENGTH) stderr += chunk
    })

    // Why the fetch was stopped, if it was
    let stoppedBecause: string | undefined
    const stop = (reason: string) => {
      if (stoppedBecause !== undefined) return
      stoppedBecause = reason
      try {
        if (child.pid === undefined) child.kill()
        else process.kill(-child.pid, 'SIGTERM')
      } catch {
        // Already gone (or no process groups here): the plain kill
        child.kill()
      }
    }
    const timer = setTimeout(() => {
      stop(`Timed out after ${String(Math.round(timeoutMs / 1000))} seconds`)
    }, timeoutMs)
    const onAbort = () => {
      stop('Stopped')
    }
    signal?.addEventListener('abort', onAbort)

    const finish = (error: Error | undefined) => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', onAbort)
      if (error === undefined) resolve()
      else reject(error)
    }
    child.on('error', (error) => {
      finish(new Error(`Can't run git: ${error.message}`))
    })
    child.on('close', (code) => {
      if (stoppedBecause !== undefined) finish(new Error(stoppedBecause))
      else if (code === 0) finish(undefined)
      else finish(new Error(failureReason(stderr, code)))
    })
  })
}

// The ssh command git would run for this repo: `GIT_SSH_COMMAND`, else the
// repo's (or the user's) `core.sshCommand`, else plain `ssh`
function userSshCommand(cwd: string): Promise<string> {
  const fromEnv = process.env['GIT_SSH_COMMAND']
  if (fromEnv !== undefined && fromEnv.trim() !== '') {
    return Promise.resolve(fromEnv)
  }
  return new Promise((resolve) => {
    execFile(
      'git',
      ['config', '--get', 'core.sshCommand'],
      { cwd },
      (error, stdout) => {
        const configured = stdout.trim()
        // Not set (git exits with 1) or unreadable: git's default
        resolve(error !== null || configured === '' ? 'ssh' : configured)
      }
    )
  })
}

function failureReason(stderr: string, code: number | null): string {
  // ssh ends its lines with a carriage return too
  const text = stderr.replace(/\r\n/g, '\n').trim()
  if (text === '') return `git fetch failed (exit code ${String(code)})`
  return text.length > MAX_REASON_LENGTH
    ? `${text.slice(0, MAX_REASON_LENGTH)}…`
    : text
}
