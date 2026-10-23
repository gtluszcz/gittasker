import express from 'express'
import type { Project } from '@monorepo/filesystem/src/project'
import { serializeWorktree } from '@monorepo/server/src/serialize'

export function createApp(project: Project) {
  const app = express()

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true })
  })

  app.get('/api/worktrees', (_req, res) => {
    res.json([...project.worktrees.values()].map(serializeWorktree))
  })

  return app
}
