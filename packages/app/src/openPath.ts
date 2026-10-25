import { execFile } from 'node:child_process'
import { realpath, stat } from 'node:fs/promises'
import { basename, dirname, isAbsolute, relative, sep } from 'node:path'
import { promisify } from 'node:util'
import { createDataStore } from '@monorepo/server/src/dataStore'
import { describeProject } from '@monorepo/server/src/projectInfo'

const execFileAsync = promisify(execFile)

// Extensions (lowercase, no dot) of files that macOS, or an app it hands
// them to, would run, install, mount or follow when opened, rather than show:
// scripts and their launchers, installers, disk images, app and plugin
// bundles, link files (which open another file or app), archives (Archive
// Utility unpacks them on open) and other systems' executables.
const refusedExtensions = new Set([
  // Terminal: runs the file, or a command stored in it
  'command',
  'tool',
  'terminal',
  'sh',
  'bash',
  'zsh',
  'csh',
  'tcsh',
  'ksh',
  'fish',
  // Script launchers (Python Launcher, Jar Launcher, Script Editor, Automator)
  'py',
  'pyw',
  'pyc',
  'pyo',
  'pyz',
  'rb',
  'pl',
  'php',
  'jar',
  'jnlp',
  'scpt',
  'scptd',
  'applescript',
  'workflow',
  'wflow',
  'action',
  'shortcut',
  // Installers, profiles and disk images
  'pkg',
  'mpkg',
  'dmg',
  'iso',
  'img',
  'sparseimage',
  'sparsebundle',
  'mobileconfig',
  'xip',
  // Bundles and plugins (folders, refused anyway; listed for packed copies)
  'app',
  'appex',
  'bundle',
  'plugin',
  'prefpane',
  'saver',
  'qlgenerator',
  'mdimporter',
  'kext',
  'osax',
  'service',
  'xpc',
  'framework',
  'dylib',
  'so',
  // Link files: open the file, app or URL they point to
  'webloc',
  'inetloc',
  'fileloc',
  'url',
  'lnk',
  'desktop',
  // Archives
  'zip',
  'tar',
  'gz',
  'tgz',
  'bz2',
  'xz',
  '7z',
  'rar',
  'cpgz',
  // Browser extensions
  'crx',
  'xpi',
  'safariextz',
  // Other systems' executables
  'exe',
  'msi',
  'bat',
  'cmd',
  'ps1',
  'vbs',
  'scr',
  'appimage',
  'run',
  'bin',
])

// The extension the system would go by: what follows the name's last dot,
// also for a name that starts with one (`.command`)
function extensionOf(path: string): string {
  const name = basename(path)
  const dot = name.lastIndexOf('.')
  return dot === -1 ? '' : name.slice(dot + 1).toLowerCase()
}

// Whether `path` is `folder` or inside it (both real, absolute paths)
function isInside(folder: string, path: string): boolean {
  const rest = relative(folder, path)
  return rest !== '..' && !rest.startsWith(`..${sep}`) && !isAbsolute(rest)
}

// Checks a path the page asked `window.native.openPath` to open, and
// resolves with the real path to hand to `shell.openPath`; rejects, saying
// why, for anything else. The page is not trusted: the path is opened only
// if it's an existing regular file (no folder, so no app bundle) with no
// executable bit and no extension in `refusedExtensions`, inside the
// working tree of a git worktree (not in its `.git`) whose repo is one of
// the projects stored in `dataDir`, after resolving symlinks. Nothing here
// runs the file; `git` runs with the file's folder as its working folder.
export async function checkOpenPath(
  path: unknown,
  dataDir: string
): Promise<string> {
  if (typeof path !== 'string' || !isAbsolute(path) || path.includes('\0')) {
    throw new Error(`Not an absolute path: ${String(path)}`)
  }
  let real: string
  try {
    real = await realpath(path)
  } catch {
    throw new Error(`No such file: ${path}`)
  }
  const stats = await stat(real)
  if (!stats.isFile()) throw new Error(`Not a regular file: ${path}`)
  if ((stats.mode & 0o111) !== 0) throw new Error(`Executable: ${path}`)
  if (refusedExtensions.has(extensionOf(real))) {
    throw new Error(`Refused file type: ${path}`)
  }

  const folder = dirname(real)
  let worktree: string
  let projectId: string
  try {
    const { stdout } = await execFileAsync(
      'git',
      ['rev-parse', '--show-toplevel'],
      { cwd: folder }
    )
    worktree = await realpath(stdout.trim())
    projectId = describeProject(folder).id
  } catch {
    throw new Error(`Not in a git worktree: ${path}`)
  }
  const inWorktree = relative(worktree, real)
  if (
    !isInside(worktree, real) ||
    inWorktree.split(sep).some((segment) => segment === '.git')
  ) {
    throw new Error(`Not in a git worktree: ${path}`)
  }

  const { projects } = await createDataStore(dataDir).read()
  if (!Object.hasOwn(projects, projectId)) {
    throw new Error(`Not in a stored project: ${path}`)
  }
  return real
}
