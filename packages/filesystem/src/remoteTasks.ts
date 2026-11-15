import { spawn } from 'node:child_process'
import { taskId } from '@monorepo/filesystem/src/task'
import { parseTaskFile } from '@monorepo/filesystem/src/taskFile/parseTaskFile'
import type { Content } from '@monorepo/filesystem/src/taskFile/versions'

// A task file larger than this isn't read: its copy is an unreadable one
export const MAX_REMOTE_TASK_BYTES = 1_000_000

// One task file on a remote-tracking branch
export type RemoteTask = {
  id: string
  // Its path in the repo, e.g. `tasks/abc.md`
  path: string
  // The parsed task, or why the file couldn't be read or parsed
  content: Content | Error
}

// A remote-tracking branch with the task files at its tip
export type RemoteBranch = {
  // As git shows it: `origin/main`, `origin/tasks/abc`
  name: string
  // In the order of their file names
  tasks: RemoteTask[]
}

// The copy of a task that stands for all its copies on the remote
export type RemoteTaskCopy = {
  // The branch it's on (`RemoteBranch.name`)
  branch: string
  task: RemoteTask
}

export type RemoteTaskReader = {
  // The remote's branches as they are in the repo now (as of the last
  // fetch), each with its task files. Rejects if git can't be run or the
  // repo can't be read.
  read: () => Promise<RemoteBranch[]>
}

// Reads the task files of every remote-tracking branch of `remote` in the
// repo at `cwd` (any folder of it), but not `<remote>/HEAD`: the files in
// the top-level `tasks/` folder of each branch's tip, with the worktrees'
// id rule (the file's name without its extension; the first by name if
// two share one) and parser. Everything comes straight from git's objects:
// nothing is checked out, written or fetched.
//
// It takes a fixed number of git processes however many branches there
// are (`for-each-ref`, then `cat-file` in batch mode), and the reader
// remembers what it has read by object id: a `tasks/` folder or a file
// that hasn't changed since the last `read`, or that several branches
// share, is neither read from git nor parsed again. So `read` after a
// fetch that brought nothing new costs two short git calls.
//
// A branch with no `tasks/` folder (or a `tasks` that's a file) has no
// tasks. Only regular files count, as in a worktree: no folders, symlinks
// or submodules. A file over `MAX_REMOTE_TASK_BYTES` isn't read, and one
// that isn't a task file fails to parse; either is one unreadable copy,
// and nothing else is affected.
export function createRemoteTaskReader(
  cwd: string,
  remote = 'origin'
): RemoteTaskReader {
  // What's been read, by git object id; only what the last `read` used
  let trees = new Map<string, TreeFile[]>()
  let files = new Map<string, Content | Error>()

  const read = async (): Promise<RemoteBranch[]> => {
    const refs = await listBranches(cwd, remote)
    if (refs.length === 0) {
      trees = new Map()
      files = new Map()
      return []
    }

    // Each branch's `tasks/` folder, as a tree id (`undefined`: none)
    const folders = await taskFolders(
      cwd,
      refs.map((ref) => ref.commit)
    )

    const usedTrees = new Map<string, TreeFile[]>()
    const unreadTrees = new Set<string>()
    for (const tree of folders) {
      if (tree === undefined) continue
      const known = trees.get(tree)
      if (known === undefined) unreadTrees.add(tree)
      else usedTrees.set(tree, known)
    }
    for (const [tree, entries] of await readTrees(cwd, [...unreadTrees])) {
      usedTrees.set(tree, entries)
    }

    const usedFiles = new Map<string, Content | Error>()
    const unreadFiles = new Set<string>()
    for (const entries of usedTrees.values()) {
      for (const { blob } of entries) {
        const known = files.get(blob)
        if (known === undefined) unreadFiles.add(blob)
        else usedFiles.set(blob, known)
      }
    }
    for (const [blob, content] of await readFiles(cwd, [...unreadFiles])) {
      usedFiles.set(blob, content)
    }

    trees = usedTrees
    files = usedFiles

    return refs.map((ref, index) => {
      const tree = folders[index]
      const entries = tree === undefined ? [] : (usedTrees.get(tree) ?? [])
      const tasks = new Map<string, RemoteTask>()
      for (const { name, blob } of entries) {
        const id = taskId(name)
        if (tasks.has(id)) continue
        tasks.set(id, {
          id,
          path: `tasks/${name}`,
          content: usedFiles.get(blob) ?? new Error('File not read'),
        })
      }
      return { name: ref.name, tasks: [...tasks.values()] }
    })
  }

  // One at a time, in order: two reads at once would both read what
  // neither has yet
  let queue: Promise<unknown> = Promise.resolve()
  return {
    read: () => {
      const result = queue.then(read)
      queue = result.catch(() => undefined)
      return result
    },
  }
}

// One copy per task for all of a remote's branches (the "Latest snapshot"
// rule's part that needs no worktree, `AGENTS.md`): the parsed copy with
// the newest `updatedAt`, and among equals the one on the branch whose
// name sorts first. A copy that can't be parsed stands for a task only
// when none of its copies on the remote parses (then the one on the branch
// that sorts first). Sorted by id.
export function selectRemoteTasks(
  branches: readonly RemoteBranch[]
): RemoteTaskCopy[] {
  const best = new Map<string, RemoteTaskCopy>()
  for (const branch of branches) {
    for (const task of branch.tasks) {
      const copy = { branch: branch.name, task }
      const current = best.get(task.id)
      if (current === undefined || compareCopies(copy, current) < 0) {
        best.set(task.id, copy)
      }
    }
  }
  return [...best.values()].sort((a, b) => compareText(a.task.id, b.task.id))
}

// The ids of the tasks with a copy on the branch `name` (`origin/main`),
// parsed or not; none if there's no such branch
export function tasksOnBranch(
  branches: readonly RemoteBranch[],
  name: string
): ReadonlySet<string> {
  const branch = branches.find((branch) => branch.name === name)
  return new Set(branch?.tasks.map((task) => task.id))
}

// Negative when `a` is the better copy
function compareCopies(a: RemoteTaskCopy, b: RemoteTaskCopy): number {
  const aContent = a.task.content
  const bContent = b.task.content
  const aParsed = !(aContent instanceof Error)
  const bParsed = !(bContent instanceof Error)
  if (aParsed !== bParsed) return aParsed ? -1 : 1
  if (!(aContent instanceof Error) && !(bContent instanceof Error)) {
    // `updatedAt` always has `toISOString()`'s exact form (the parser
    // checks), so text order is time order
    const byTime = compareText(bContent.updatedAt, aContent.updatedAt)
    if (byTime !== 0) return byTime
  }
  return compareText(a.branch, b.branch)
}

// Code-unit order, the same everywhere (unlike `localeCompare`)
function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

type BranchRef = { name: string; commit: string }

// A regular file in a `tasks/` folder
type TreeFile = { name: string; blob: string }

// The remote's branches, by name, each with its tip's commit id
async function listBranches(cwd: string, remote: string): Promise<BranchRef[]> {
  const prefix = `refs/remotes/${remote}/`
  const output = await git(cwd, [
    'for-each-ref',
    '--format=%(objectname) %(refname)',
    prefix,
  ])
  const refs: BranchRef[] = []
  for (const line of output.toString('utf8').split('\n')) {
    const space = line.indexOf(' ')
    if (space === -1) continue
    const refname = line.slice(space + 1)
    // `<remote>/HEAD` only points at another branch
    if (!refname.startsWith(prefix) || refname === `${prefix}HEAD`) continue
    refs.push({
      name: refname.slice('refs/remotes/'.length),
      commit: line.slice(0, space),
    })
  }
  return refs.sort((a, b) => compareText(a.name, b.name))
}

// For each commit, the id of its top-level `tasks` tree, or `undefined` if
// it has none (no such path, or it isn't a folder)
async function taskFolders(
  cwd: string,
  commits: readonly string[]
): Promise<(string | undefined)[]> {
  const output = await git(
    cwd,
    ['cat-file', '--batch-check'],
    commits.map((commit) => `${commit}:tasks\n`).join('')
  )
  const lines = output.toString('utf8').split('\n')
  return commits.map((_commit, index) => {
    // `<id> <type> <size>`, or `<what was asked> missing`
    const [id, type] = (lines[index] ?? '').split(' ')
    return id !== undefined && type === 'tree' ? id : undefined
  })
}

// The regular files of each tree, by tree id
async function readTrees(
  cwd: string,
  ids: readonly string[]
): Promise<Map<string, TreeFile[]>> {
  const result = new Map<string, TreeFile[]>()
  if (ids.length === 0) return result
  const objects = parseBatch(
    await git(cwd, ['cat-file', '--batch'], ids.map((id) => `${id}\n`).join(''))
  )
  ids.forEach((id, index) => {
    const object = objects[index]
    result.set(
      id,
      object?.type === 'tree' ? parseTree(object.data, id.length / 2) : []
    )
  })
  return result
}

// Each file's parsed content (or why it has none), by blob id. Sizes are
// asked first, so a huge file is never loaded.
async function readFiles(
  cwd: string,
  ids: readonly string[]
): Promise<Map<string, Content | Error>> {
  const result = new Map<string, Content | Error>()
  if (ids.length === 0) return result

  const sizes = (
    await git(
      cwd,
      ['cat-file', '--batch-check'],
      ids.map((id) => `${id}\n`).join('')
    )
  )
    .toString('utf8')
    .split('\n')
  const wanted: string[] = []
  ids.forEach((id, index) => {
    const [, type, size] = (sizes[index] ?? '').split(' ')
    if (type !== 'blob') {
      result.set(id, new Error('File can’t be read'))
    } else if (Number(size) > MAX_REMOTE_TASK_BYTES) {
      result.set(
        id,
        new Error(`File too large to read (${String(size)} bytes)`)
      )
    } else {
      wanted.push(id)
    }
  })
  if (wanted.length === 0) return result

  const objects = parseBatch(
    await git(
      cwd,
      ['cat-file', '--batch'],
      wanted.map((id) => `${id}\n`).join('')
    )
  )
  wanted.forEach((id, index) => {
    const object = objects[index]
    result.set(
      id,
      object?.type === 'blob'
        ? parseTaskFile(object.data.toString('utf8'))
        : new Error('File can’t be read')
    )
  })
  return result
}

type BatchObject = { type: string; data: Buffer } | undefined

// The objects in `git cat-file --batch`'s output, in the order asked for:
// `<id> <type> <size>\n<data>\n` each, or `<what was asked> missing\n`
// (`undefined`)
function parseBatch(output: Buffer): BatchObject[] {
  const objects: BatchObject[] = []
  let offset = 0
  while (offset < output.length) {
    const lineEnd = output.indexOf(0x0a, offset)
    if (lineEnd === -1) break
    const [, type, size] = output.toString('utf8', offset, lineEnd).split(' ')
    offset = lineEnd + 1
    if (type === undefined || size === undefined || type === 'missing') {
      objects.push(undefined)
      continue
    }
    const length = Number(size)
    objects.push({ type, data: output.subarray(offset, offset + length) })
    offset += length + 1
  }
  return objects
}

// The regular files in a raw tree object: entries of `<mode> <name>\0`
// followed by the entry's object id as `idBytes` bytes
function parseTree(data: Buffer, idBytes: number): TreeFile[] {
  const entries: TreeFile[] = []
  let offset = 0
  while (offset < data.length) {
    const space = data.indexOf(0x20, offset)
    const nul = data.indexOf(0x00, space)
    if (space === -1 || nul === -1) break
    const mode = data.toString('utf8', offset, space)
    const name = data.toString('utf8', space + 1, nul)
    const blob = data.toString('hex', nul + 1, nul + 1 + idBytes)
    offset = nul + 1 + idBytes
    // Regular files only (plain or executable): no folders (`40000`),
    // symlinks (`120000`) or submodules (`160000`)
    if (mode === '100644' || mode === '100755') entries.push({ name, blob })
  }
  return entries
}

// Runs git in `cwd` with `input` on its stdin; resolves with its stdout
function git(cwd: string, args: string[], input = ''): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const child = spawn('git', args, {
      cwd,
      stdio: ['pipe', 'pipe', 'pipe'],
    })
    const stdout: Buffer[] = []
    let stderr = ''
    child.stdout.on('data', (chunk: Buffer) => stdout.push(chunk))
    child.stderr.setEncoding('utf8')
    child.stderr.on('data', (chunk: string) => {
      if (stderr.length < 2000) stderr += chunk
    })
    child.on('error', reject)
    child.on('close', (code) => {
      if (code === 0) resolve(Buffer.concat(stdout))
      else {
        reject(
          new Error(
            `git ${args[0] ?? ''} failed: ${stderr.trim() || `exit code ${String(code)}`}`
          )
        )
      }
    })
    // Git may exit before reading everything (not a repo): not this
    // call's error to report
    child.stdin.on('error', () => undefined)
    child.stdin.end(input)
  })
}
