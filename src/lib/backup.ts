import { db } from './db'

const TABLES = ['lessons', 'terms', 'questions', 'cards', 'attempts', 'results', 'settings', 'activity', 'topics', 'levels', 'sheets', 'drafts'] as const

export async function exportBackup() {
  const data: Record<string, unknown[]> = {}
  for (const t of TABLES) data[t] = await db.table(t).toArray()
  return JSON.stringify({ app: 'let-reviewer', version: 2, exportedAt: new Date().toISOString(), data })
}

const revive = (_k: string, v: unknown) =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v) ? new Date(v) : v

export async function importBackup(text: string) {
  const parsed = JSON.parse(text, revive)
  if (parsed?.app !== 'let-reviewer' || !parsed.data) throw new Error('This file is not a LET Reviewer backup.')
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      await db.table(t).clear()
      const rows = parsed.data[t]
      if (Array.isArray(rows)) await db.table(t).bulkAdd(rows)
    }
  })
}
